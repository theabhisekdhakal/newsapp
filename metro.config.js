// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// `backend/` is the Python companion API (its own venv, thousands of files). It is never
// part of the JS bundle, so keep Metro from crawling or resolving anything inside it.
const backendDir = path.resolve(__dirname, 'backend').replace(/[/\\]/g, '[/\\\\]');
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList ?? []),
  new RegExp(`^${backendDir}[/\\\\].*`),
];

module.exports = config;
