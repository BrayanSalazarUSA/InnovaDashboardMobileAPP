// Local test builds have a separate identity and cannot replace the installed app.
module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_CONTROLLED_LOCAL !== 'true') return config;
  const android = { ...config.android, package: 'com.vinixius99.pendingreportsmobile.controlledlocal', allowBackup: false };
  delete android.googleServicesFile;
  return {
    ...config,
    name: 'Innova Pruebas Locales',
    scheme: 'innovacontrolledlocal',
    android,
    ios: { ...config.ios, bundleIdentifier: 'com.vinixius99.pendingreportsmobile.controlledlocal' },
    plugins: (config.plugins || []).filter(plugin => (Array.isArray(plugin) ? plugin[0] : plugin) !== './plugins/withReleaseSigning'),
  };
};
