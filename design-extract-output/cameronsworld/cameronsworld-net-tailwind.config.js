/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
    colors: {
        primary: {
            '50': 'hsl(240, 100%, 97%)',
            '100': 'hsl(240, 100%, 94%)',
            '200': 'hsl(240, 100%, 86%)',
            '300': 'hsl(240, 100%, 76%)',
            '400': 'hsl(240, 100%, 64%)',
            '500': 'hsl(240, 100%, 50%)',
            '600': 'hsl(240, 100%, 40%)',
            '700': 'hsl(240, 100%, 32%)',
            '800': 'hsl(240, 100%, 24%)',
            '900': 'hsl(240, 100%, 16%)',
            '950': 'hsl(240, 100%, 10%)',
            DEFAULT: '#0000ee'
        },
        secondary: {
            '50': 'hsl(60, 100%, 97%)',
            '100': 'hsl(60, 100%, 94%)',
            '200': 'hsl(60, 100%, 86%)',
            '300': 'hsl(60, 100%, 76%)',
            '400': 'hsl(60, 100%, 64%)',
            '500': 'hsl(60, 100%, 50%)',
            '600': 'hsl(60, 100%, 40%)',
            '700': 'hsl(60, 100%, 32%)',
            '800': 'hsl(60, 100%, 24%)',
            '900': 'hsl(60, 100%, 16%)',
            '950': 'hsl(60, 100%, 10%)',
            DEFAULT: '#feff58'
        },
        accent: {
            '50': 'hsl(0, 100%, 97%)',
            '100': 'hsl(0, 100%, 94%)',
            '200': 'hsl(0, 100%, 86%)',
            '300': 'hsl(0, 100%, 76%)',
            '400': 'hsl(0, 100%, 64%)',
            '500': 'hsl(0, 100%, 50%)',
            '600': 'hsl(0, 100%, 40%)',
            '700': 'hsl(0, 100%, 32%)',
            '800': 'hsl(0, 100%, 24%)',
            '900': 'hsl(0, 100%, 16%)',
            '950': 'hsl(0, 100%, 10%)',
            DEFAULT: '#ff0000'
        },
        'neutral-50': '#000000',
        'neutral-100': '#ffffff',
        'neutral-200': '#808080',
        'neutral-300': '#a0a0a0',
        'neutral-400': '#c0c0c0',
        'neutral-500': '#323232',
        'neutral-600': '#cccccc',
        'neutral-700': '#6d6d6d',
        'neutral-800': '#dfdfdf',
        'neutral-900': '#777777',
        background: '#000000',
        foreground: '#000000'
    },
    fontFamily: {
        sans: [
            'sans-serif',
            'sans-serif'
        ],
        heading: [
            'Times',
            'sans-serif'
        ],
        body: [
            'Calculator',
            'sans-serif'
        ],
        font5: [
            'GT-Cinetype-Regular',
            'sans-serif'
        ]
    },
    fontSize: {
        '22': [
            '22px',
            {
                lineHeight: 'normal'
            }
        ],
        '24': [
            '24px',
            {
                lineHeight: 'normal'
            }
        ],
        '25': [
            '25px',
            {
                lineHeight: 'normal'
            }
        ],
        '26': [
            '26px',
            {
                lineHeight: 'normal'
            }
        ],
        '27': [
            '27px',
            {
                lineHeight: '27px'
            }
        ],
        '28': [
            '28px',
            {
                lineHeight: '28px'
            }
        ],
        '30': [
            '30px',
            {
                lineHeight: 'normal'
            }
        ],
        '35': [
            '35px',
            {
                lineHeight: 'normal'
            }
        ],
        '36': [
            '36px',
            {
                lineHeight: '36px'
            }
        ],
        '37': [
            '37px',
            {
                lineHeight: 'normal'
            }
        ],
        '39': [
            '39px',
            {
                lineHeight: '28px'
            }
        ],
        '40': [
            '40px',
            {
                lineHeight: '39px'
            }
        ],
        '46': [
            '46px',
            {
                lineHeight: '35px'
            }
        ],
        '55': [
            '55px',
            {
                lineHeight: '72px'
            }
        ],
        '98.4': [
            '98.4px',
            {
                lineHeight: '98.4px'
            }
        ]
    },
    spacing: {
        '0': '1px',
        '1': '23px',
        '2': '45px',
        '3': '48px',
        '4': '57px',
        '5': '60px',
        '6': '65px',
        '7': '69px',
        '8': '80px',
        '9': '96px',
        '10': '100px',
        '11': '110px',
        '12': '115px',
        '13': '120px',
        '14': '128px',
        '15': '150px',
        '16': '159px',
        '17': '170px',
        '18': '187px',
        '19': '211px',
        '20': '225px',
        '21': '240px',
        '22': '280px',
        '23': '327px',
        '24': '335px',
        '25': '372px',
        '26': '400px',
        '27': '432px',
        '28': '435px',
        '29': '441px',
        '30': '460px',
        '31': '492px'
    },
    boxShadow: {
        sm: 'rgb(192, 120, 80) 0px 0px 0px 1px inset',
        md: 'rgba(75, 94, 120, 0.5) 0px 0px 10px 0px inset',
        xl: 'rgba(0, 0, 0, 0.5) 0px 5px 30px -9px'
    },
    container: {
        center: true,
        padding: '0px'
    },
    maxWidth: {
        container: '1170px'
    }
},
  },
};
