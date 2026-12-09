/* eslint-disable @typescript-eslint/no-var-requires */
const path = require('path')

/** @type {import('next').NextConfig} */

// Remove this if you're not using Fullcalendar features

module.exports = {
  trailingSlash: true,
  reactStrictMode: false,
  staticPageGenerationTimeout: 180,
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
  
  webpack: config => {
    config.resolve.alias = {
      ...config.resolve.alias,
      apexcharts: path.resolve(__dirname, './node_modules/apexcharts-clevision'),
      // Fix for FullCalendar Preact resolution
      preact: path.resolve(__dirname, './node_modules/preact')
    }
    

    return config
  }
}
