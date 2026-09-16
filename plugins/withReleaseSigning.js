const { withAppBuildGradle } = require("expo/config-plugins");

/**
 * Firma el APK de release con el keystore de Innova.
 *
 * Por que existe esto: la plantilla de Expo firma el release con
 * android/app/debug.keystore, que es la llave de depuracion publica de Android
 * (la misma en todas las maquinas del mundo). Android no deja actualizar una
 * app instalada si la firma cambia, asi que un APK firmado con esa llave no se
 * instala encima del que ya tienen los agentes: sale "conflicto con un paquete"
 * y la unica salida seria desinstalar y perder la sesion y la configuracion.
 *
 * Como prebuild --clean borra android/ entera, editar el build.gradle a mano no
 * sirve: se pierde en el siguiente prebuild. Este plugin lo vuelve a dejar en
 * su sitio cada vez.
 *
 * El keystore y sus claves viven en credentials/, fuera de git.
 */

const MARKER = "innova-release-signing";

const SIGNING_CONFIG = `
        release {
            // ${MARKER}
            def innovaCreds = rootProject.file('../credentials/keystore.properties')
            if (innovaCreds.exists()) {
                def creds = new Properties()
                innovaCreds.withInputStream { creds.load(it) }
                storeFile rootProject.file('../credentials/' + creds.getProperty('storeFile'))
                storePassword creds.getProperty('storePassword')
                keyAlias creds.getProperty('keyAlias')
                keyPassword creds.getProperty('keyPassword')
            }
        }
`;

const RELEASE_SIGNING_LINE =
  "signingConfig rootProject.file('../credentials/keystore.properties').exists() " +
  "? signingConfigs.release : signingConfigs.debug";

function patch(contents) {
  if (contents.includes(MARKER)) return contents;

  // 1. Agregar el signingConfig "release" junto al "debug" que trae la plantilla.
  const configsAt = contents.indexOf("signingConfigs {");
  if (configsAt < 0) {
    console.warn("[withReleaseSigning] no se encontro signingConfigs en build.gradle");
    return contents;
  }

  const afterConfigs = contents.indexOf("\n", configsAt) + 1;
  let next = contents.slice(0, afterConfigs) + SIGNING_CONFIG + contents.slice(afterConfigs);

  // 2. Que buildTypes.release use ese signingConfig cuando el keystore este.
  //    Sin keystore sigue firmando con debug, para no romper a quien solo
  //    quiere compilar y probar en su maquina.
  const typesAt = next.indexOf("buildTypes {");
  const releaseAt = typesAt < 0 ? -1 : next.indexOf("release {", typesAt);
  const debugLineAt =
    releaseAt < 0 ? -1 : next.indexOf("signingConfig signingConfigs.debug", releaseAt);

  if (debugLineAt < 0) {
    console.warn("[withReleaseSigning] no se encontro buildTypes.release en build.gradle");
    return next;
  }

  next =
    next.slice(0, debugLineAt) +
    RELEASE_SIGNING_LINE +
    next.slice(debugLineAt + "signingConfig signingConfigs.debug".length);

  return next;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== "groovy") {
      console.warn("[withReleaseSigning] build.gradle no es groovy, no se toca");
      return mod;
    }

    mod.modResults.contents = patch(mod.modResults.contents);
    return mod;
  });
};

// Expuesto para poder probar el parche sin correr un prebuild completo.
module.exports.patch = patch;
