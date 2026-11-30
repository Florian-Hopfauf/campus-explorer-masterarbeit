// Metro's default assetExts has no 3D formats; .bin covers glTF buffers.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('glb', 'gltf', 'bin');

module.exports = config;
