const { withAndroidManifest } = require("expo/config-plugins");

/**
 * Le pide a Android mas memoria para la app.
 *
 * Un reporte puede llevar hasta 12 fotos. Aunque se muestren del tamano de una
 * estampilla, Android las descomprime enteras para dibujarlas, y el limite
 * normal de memoria por app se queda corto: el sistema mata la app sin ningun
 * error, que es justo lo que pasaba al agregar varias fotos.
 *
 * Esto es el cinturon; el tirante es resizeMethod="resize" en las miniaturas.
 */
module.exports = function withLargeHeap(config) {
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults?.manifest?.application?.[0];

    if (application?.$) {
      application.$["android:largeHeap"] = "true";
    }

    return mod;
  });
};
