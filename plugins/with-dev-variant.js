// Debug build gets its own application id and label, so dev and release coexist.
const fs = require('fs');
const path = require('path');
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const DEV_LABEL = 'Campus Explorer Dev';

// Embed the JS bundle in debug so the dev app runs without Metro. The bundle
// must stay __DEV__=false (Expo throws in an embedded dev bundle), so dev aids
// key off EXPO_PUBLIC_DEV_BUILD, preloaded for the debug bundle task only.
const EMBED_MARKER = '// campus-explorer: embed JS in debug so the dev app runs without Metro';
const EMBED_BLOCK = `
${EMBED_MARKER}
react { debuggableVariants = [] }
afterEvaluate { tasks.named("createBundleDebugJsAndAssets").configure { it.nodeExecutableAndArgs.set(["node", "-r", "\${rootDir}/../tools/dev-build-env.cjs".toString()]) } }
`;

module.exports = (config) => {
  config = withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('applicationIdSuffix ".dev"')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /buildTypes\s*\{\s*debug\s*\{/,
        (match) => `${match}\n            applicationIdSuffix ".dev"`,
      );
    }
    if (!cfg.modResults.contents.includes(EMBED_MARKER)) {
      cfg.modResults.contents += EMBED_BLOCK;
    }
    return cfg;
  });
  // Debug source-set resource, unlike resValue, avoids a duplicate-resource clash.
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/debug/res/values');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'strings.xml'),
        `<resources>\n  <string name="app_name">${DEV_LABEL}</string>\n</resources>\n`,
      );
      return cfg;
    },
  ]);
};
