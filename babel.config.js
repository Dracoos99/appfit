module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Drizzle's migrations.js imports the .sql files; this inlines them as strings
    // (https://orm.drizzle.team/docs/connect-expo-sqlite).
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
