/**
 * Pins the Gradle daemon to JDK 17. Newer Android Studio bundles JDK 25, which
 * breaks React Native's native (prefab/CMake) build steps. Written on every
 * prebuild so regenerating `android/` doesn't lose it.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const CONTENTS = `# React Native native builds need JDK 17-21 (JDK 25 breaks prefab).
toolchainVersion=17
`;

module.exports = function withGradleJdk17(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'gradle');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'gradle-daemon-jvm.properties'), CONTENTS);
      return cfg;
    },
  ]);
};
