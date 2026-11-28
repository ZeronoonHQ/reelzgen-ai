import { extendTheme } from '@mui/joy/styles';

const theme = extendTheme({
    colorSchemes: {
        light: {
            palette: {
                primary: {
                    solidBg: '#6200EE', // Custom primary color
                    solidHoverBg: '#3700B3',
                },
                neutral: {
                    solidBg: '#03DAC6', // Custom secondary color
                },
            },
        },
    },
    typography: {
        h3: {
            fontSize: '1.5rem',
            fontWeight: 500,
            lineHeight: 1.4,
        },
        'body-lg': {
            fontSize: '1rem',
            fontWeight: 400,
            lineHeight: 1.5,
        },
    },
});

export default theme;