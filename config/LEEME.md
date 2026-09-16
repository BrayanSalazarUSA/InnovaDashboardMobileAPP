# config/

## google-services.json

Aquí va el `google-services.json` de Firebase. **No lo borres.**

`android/` está en el `.gitignore` y `expo prebuild --clean` la borra entera en
cada regeneración, así que si el archivo vive solo ahí dentro se pierde cada vez.
Por eso la copia buena vive en esta carpeta y el script la repone.

Para compilar:

```bash
./scripts/preparar-android.sh
cd android && ./gradlew assembleRelease
```

El script verifica que el nombre del paquete del archivo coincida con el de
`app.json` antes de hacer nada. Si no coincide, Gradle fallaría más adelante con
un mensaje mucho menos claro.

## Si hay que volver a descargarlo

Firebase Console → proyecto `dashboard-app-innova` → Configuración del proyecto
→ Tus apps → Android → `google-services.json`.

El nombre del paquete tiene que ser exactamente:

```
com.vinixius99.pendingreportsmobile
```
