/** @type {import('tailwindcss').Config} */
export default {
    content: [
      "./src/**/*.{js,jsx,ts,tsx}", // Includes all components in the `src` folder
      "./src/pages/**/*.{js,jsx,ts,tsx}",
      "./index.html"
    ],
    theme: {
      extend: {}, // Customize themes here if needed
    },
    variants: {
      extend: {
        typography: ['first'],
        colors: {
          primary: '#F5FAFF',
          darkShade: '#333333',
        },
      },
    },
    plugins: [], // Add plugins here if needed
  };