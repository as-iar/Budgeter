/**
 * Keeps budget data off Google's cloud backup while still allowing a direct
 * phone-to-phone transfer (e.g. Samsung Smart Switch).
 *
 * - Android 12+: `dataExtractionRules` excludes everything from cloud backup
 *   but includes it for device-to-device transfer.
 * - Android 11 and below: `fullBackupContent` excludes everything (those
 *   versions can't tell cloud and device transfer apart).
 */
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external'];

const dataExtractionRules = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${DOMAINS.map((d) => `    <exclude domain="${d}" path="." />`).join('\n')}
  </cloud-backup>
  <device-transfer>
${DOMAINS.filter((d) => d !== 'external').map((d) => `    <include domain="${d}" path="." />`).join('\n')}
  </device-transfer>
</data-extraction-rules>
`;

const fullBackupContent = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
${DOMAINS.map((d) => `  <exclude domain="${d}" path="." />`).join('\n')}
</full-backup-content>
`;

function withPrivateBackups(config) {
  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      const xmlDir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(xmlDir, 'data_extraction_rules.xml'), dataExtractionRules);
      fs.writeFileSync(path.join(xmlDir, 'backup_rules.xml'), fullBackupContent);
      return cfg;
    },
  ]);

  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app) {
      app.$['android:allowBackup'] = 'true';
      app.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
      app.$['android:fullBackupContent'] = '@xml/backup_rules';
    }
    return cfg;
  });
}

module.exports = withPrivateBackups;
