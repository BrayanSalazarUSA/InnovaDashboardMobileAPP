package com.vinixius99.pendingreportsmobile

import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.media.MediaMuxer
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

class SilentVideoPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(SilentVideoModule(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class SilentVideoModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val worker = Executors.newSingleThreadExecutor()
  private val activeTransformers = ConcurrentHashMap<String, Transformer>()
  override fun getName() = "SilentVideo"

  @ReactMethod
  fun prepare(source: String, promise: Promise) {
    worker.execute {
      try {
        promise.resolve(stripAudio(source))
      } catch (error: Exception) {
        Log.w(TAG, "Fast audio removal failed (${error.javaClass.simpleName}): ${error.message}")
        prepareWithTransformer(source, promise, error)
      }
    }
  }

  @ReactMethod
  fun removeTemporary(source: String, promise: Promise) {
    worker.execute {
      try {
        val file = File(Uri.parse(source).path ?: "")
        if (file.canonicalFile.parentFile == File(context.cacheDir, "silent-videos").canonicalFile) file.delete()
        promise.resolve(null)
      } catch (error: Exception) { promise.reject("CLEANUP_FAILED", error) }
    }
  }

  private fun stripAudio(source: String): WritableMap {
    val uri = Uri.parse(source)
    require(uri.scheme == "file" || uri.scheme == "content") { "Expected a local video" }
    val extractor = MediaExtractor()
    var muxer: MediaMuxer? = null
    var output: File? = null
    var complete = false
    try {
      extractor.setDataSource(context, uri, null)
      var videoTrack = -1
      var hasAudio = false
      for (index in 0 until extractor.trackCount) {
        val mime = extractor.getTrackFormat(index).getString(MediaFormat.KEY_MIME) ?: ""
        if (mime.startsWith("video/") && videoTrack < 0) videoTrack = index
        if (mime.startsWith("audio/")) hasAudio = true
      }
      require(videoTrack >= 0) { "Missing video track" }
      if (!hasAudio) return Arguments.createMap().apply {
        putString("uri", source)
        putBoolean("temporary", false)
      }

      val directory = File(context.cacheDir, "silent-videos").apply { mkdirs() }
      // Recover leftovers from interrupted uploads, never touch gallery files.
      directory.listFiles()?.filter { System.currentTimeMillis() - it.lastModified() > 86_400_000 }?.forEach { it.delete() }
      val format = extractor.getTrackFormat(videoTrack)
      val mime = format.getString(MediaFormat.KEY_MIME)
      val webm = mime == "video/x-vnd.on2.vp8" || mime == "video/x-vnd.on2.vp9"
      output = File.createTempFile("silent-", if (webm) ".webm" else ".mp4", directory)
      val writer = MediaMuxer(output.absolutePath, if (webm) MediaMuxer.OutputFormat.MUXER_OUTPUT_WEBM else MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
      muxer = writer
      val metadata = MediaMetadataRetriever()
      try {
        metadata.setDataSource(context, uri)
        val rotation = metadata.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
        if (!webm && rotation in listOf(0, 90, 180, 270)) writer.setOrientationHint(rotation)
      } catch (error: Exception) {
        // Some camera exports have incomplete metadata but can still be remuxed.
        Log.w(TAG, "Video rotation metadata unavailable (${error.javaClass.simpleName})")
      } finally { metadata.release() }

      val track = writer.addTrack(format)
      extractor.selectTrack(videoTrack)
      writer.start()
      var buffer = ByteBuffer.allocateDirect(4 * 1024 * 1024)
      val info = MediaCodec.BufferInfo()
      var samples = 0
      while (extractor.sampleTime >= 0) {
        check(!Thread.currentThread().isInterrupted) { "Cancelled" }
        if (Build.VERSION.SDK_INT >= 28) {
          val size = extractor.sampleSize
          require(size <= 32 * 1024 * 1024) { "Video sample too large" }
          if (size > buffer.capacity()) buffer = ByteBuffer.allocateDirect(size.toInt())
        }
        buffer.clear()
        val size = extractor.readSampleData(buffer, 0)
        if (size < 0) break
        require(extractor.sampleFlags and MediaExtractor.SAMPLE_FLAG_ENCRYPTED == 0) { "Encrypted video" }
        val flags = if (extractor.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
        info.set(0, size, extractor.sampleTime, flags)
        writer.writeSampleData(track, buffer, info)
        samples++
        extractor.advance()
      }
      require(samples > 0) { "Empty video" }
      writer.stop()
      writer.release()
      muxer = null

      val verification = MediaExtractor()
      try {
        verification.setDataSource(output.absolutePath)
        require(verification.trackCount == 1 && verification.getTrackFormat(0).getString(MediaFormat.KEY_MIME)?.startsWith("video/") == true) { "Invalid silent video" }
      } finally { verification.release() }
      complete = true
      return Arguments.createMap().apply {
        putString("uri", Uri.fromFile(output).toString())
        putString("type", if (webm) "video/webm" else "video/mp4")
        putBoolean("temporary", true)
      }
    } finally {
      try { muxer?.release() } finally {
        extractor.release()
        if (!complete) output?.delete()
      }
    }
  }

  @androidx.annotation.OptIn(UnstableApi::class)
  private fun prepareWithTransformer(source: String, promise: Promise, fastPathError: Exception) {
    context.runOnUiQueueThread {
      var output: File? = null
      try {
        val uri = Uri.parse(source)
        require(uri.scheme == "file" || uri.scheme == "content") { "Expected a local video" }
        val directory = File(context.cacheDir, "silent-videos").apply { mkdirs() }
        output = File.createTempFile("silent-compatible-", ".mp4", directory)
        val outputPath = output!!.absolutePath
        check(output!!.delete()) { "Could not prepare compatible video output" }
        val editedVideo = EditedMediaItem.Builder(MediaItem.fromUri(uri))
          .setRemoveAudio(true)
          .build()
        val transformer = Transformer.Builder(context)
          // Compatible H.264 is copied; unusual camera formats are transcoded.
          .setVideoMimeType(MimeTypes.VIDEO_H264)
          .addListener(object : Transformer.Listener {
            override fun onCompleted(composition: Composition, exportResult: ExportResult) {
              activeTransformers.remove(outputPath)
              worker.execute {
                try {
                  verifySilentVideo(outputPath)
                  promise.resolve(Arguments.createMap().apply {
                    putString("uri", Uri.fromFile(File(outputPath)).toString())
                    putString("type", "video/mp4")
                    putBoolean("temporary", true)
                    putString("method", "compatible")
                  })
                } catch (error: Exception) {
                  File(outputPath).delete()
                  rejectPreparation(promise, error, fastPathError)
                }
              }
            }

            override fun onError(
              composition: Composition,
              exportResult: ExportResult,
              exportException: ExportException
            ) {
              activeTransformers.remove(outputPath)
              File(outputPath).delete()
              rejectPreparation(promise, exportException, fastPathError)
            }
          })
          .build()
        activeTransformers[outputPath] = transformer
        transformer.start(editedVideo, outputPath)
      } catch (error: Exception) {
        output?.absolutePath?.let { activeTransformers.remove(it) }
        output?.delete()
        rejectPreparation(promise, error, fastPathError)
      }
    }
  }

  private fun verifySilentVideo(path: String) {
    val verification = MediaExtractor()
    try {
      verification.setDataSource(path)
      var videoTracks = 0
      var audioTracks = 0
      for (index in 0 until verification.trackCount) {
        val mime = verification.getTrackFormat(index).getString(MediaFormat.KEY_MIME) ?: ""
        if (mime.startsWith("video/")) videoTracks++
        if (mime.startsWith("audio/")) audioTracks++
      }
      require(videoTracks > 0 && audioTracks == 0) { "Invalid silent video" }
      require(File(path).length() > 0L) { "Empty silent video" }
    } finally {
      verification.release()
    }
  }

  private fun rejectPreparation(promise: Promise, error: Exception, fastPathError: Exception) {
    Log.e(
      TAG,
      "Compatible audio removal failed (${error.javaClass.simpleName}): ${error.message}; " +
        "fast path was ${fastPathError.javaClass.simpleName}: ${fastPathError.message}"
    )
    promise.reject(
      "SILENT_VIDEO_FAILED",
      "No se pudo preparar este formato de video sin audio. Selecciona otro video o vuelve a exportarlo.",
      error
    )
  }

  override fun invalidate() {
    context.runOnUiQueueThread {
      activeTransformers.values.forEach { it.cancel() }
      activeTransformers.clear()
    }
    worker.shutdownNow()
    super.invalidate()
  }

  companion object {
    private const val TAG = "InnovaSilentVideo"
  }
}
