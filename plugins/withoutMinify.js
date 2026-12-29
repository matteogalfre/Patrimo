const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'android.enableMinifyInReleaseBuilds';

/**
 * Désactive R8, qu'Expo 58 active par défaut. Il retirait le constructeur de
 * la base interne de WorkManager (utilisé par les widgets), et l'app
 * s'arrêtait dès l'ouverture (1.4.0).
 */
module.exports = (config) =>
  withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter((p) => !(p.type === 'property' && p.key === KEY));
    cfg.modResults.push({ type: 'property', key: KEY, value: 'false' });
    return cfg;
  });
