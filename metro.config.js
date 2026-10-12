const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Drizzle migrations for user.db are .sql files bundled with the app.
config.resolver.sourceExts.push('sql');

module.exports = config;
