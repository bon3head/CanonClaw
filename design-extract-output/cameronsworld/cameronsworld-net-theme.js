// React Theme — extracted from https://www.cameronsworld.net/
// Compatible with: Chakra UI, Stitches, Vanilla Extract, or any CSS-in-JS

/**
 * TypeScript type definition for this theme:
 *
 * interface Theme {
 *   colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    foreground: string;
    neutral50: string;
    neutral100: string;
    neutral200: string;
    neutral300: string;
    neutral400: string;
    neutral500: string;
    neutral600: string;
    neutral700: string;
    neutral800: string;
    neutral900: string;
 *   };
 *   fonts: {
    body: string;
 *   };
 *   fontSizes: {
    '26': string;
    '27': string;
    '28': string;
    '30': string;
    '35': string;
    '36': string;
    '37': string;
    '39': string;
    '40': string;
    '46': string;
    '55': string;
    '98.4': string;
 *   };
 *   space: {
    '1': string;
    '23': string;
    '45': string;
    '48': string;
    '57': string;
    '60': string;
    '65': string;
    '69': string;
    '80': string;
    '96': string;
    '100': string;
    '110': string;
    '115': string;
    '120': string;
    '128': string;
    '150': string;
 *   };
 *   radii: {

 *   };
 *   shadows: {
    sm: string;
    md: string;
    xl: string;
 *   };
 *   states: {
 *     hover: { opacity: number };
 *     focus: { opacity: number };
 *     active: { opacity: number };
 *     disabled: { opacity: number };
 *   };
 * }
 */

export const theme = {
  "colors": {
    "primary": "#0000ee",
    "secondary": "#feff58",
    "accent": "#ff0000",
    "background": "#000000",
    "foreground": "#000000",
    "neutral50": "#000000",
    "neutral100": "#ffffff",
    "neutral200": "#808080",
    "neutral300": "#a0a0a0",
    "neutral400": "#c0c0c0",
    "neutral500": "#323232",
    "neutral600": "#cccccc",
    "neutral700": "#6d6d6d",
    "neutral800": "#dfdfdf",
    "neutral900": "#777777"
  },
  "fonts": {
    "body": "'Calculator', sans-serif"
  },
  "fontSizes": {
    "26": "26px",
    "27": "27px",
    "28": "28px",
    "30": "30px",
    "35": "35px",
    "36": "36px",
    "37": "37px",
    "39": "39px",
    "40": "40px",
    "46": "46px",
    "55": "55px",
    "98.4": "98.4px"
  },
  "space": {
    "1": "1px",
    "23": "23px",
    "45": "45px",
    "48": "48px",
    "57": "57px",
    "60": "60px",
    "65": "65px",
    "69": "69px",
    "80": "80px",
    "96": "96px",
    "100": "100px",
    "110": "110px",
    "115": "115px",
    "120": "120px",
    "128": "128px",
    "150": "150px"
  },
  "radii": {},
  "shadows": {
    "sm": "rgb(192, 120, 80) 0px 0px 0px 1px inset",
    "md": "rgba(75, 94, 120, 0.5) 0px 0px 10px 0px inset",
    "xl": "rgba(0, 0, 0, 0.5) 0px 5px 30px -9px"
  },
  "states": {
    "hover": {
      "opacity": 0.08
    },
    "focus": {
      "opacity": 0.12
    },
    "active": {
      "opacity": 0.16
    },
    "disabled": {
      "opacity": 0.38
    }
  }
};

// MUI v5 theme
export const muiTheme = {
  "palette": {
    "primary": {
      "main": "#0000ee",
      "light": "hsl(240, 100%, 62%)",
      "dark": "hsl(240, 100%, 32%)"
    },
    "secondary": {
      "main": "#feff58",
      "light": "hsl(60, 100%, 82%)",
      "dark": "hsl(60, 100%, 52%)"
    },
    "background": {
      "default": "#000000",
      "paper": "#0c030b"
    },
    "text": {
      "primary": "#000000",
      "secondary": "#ffffff"
    }
  },
  "typography": {
    "fontFamily": "'Georgia', sans-serif",
    "h1": {
      "fontSize": "37px",
      "fontWeight": "700",
      "lineHeight": "normal"
    }
  },
  "shape": {},
  "shadows": [
    "rgb(0, 0, 0) 0px 0px 0px 1px inset",
    "rgb(150, 150, 150) 0px 0px 0px 1px inset",
    "rgba(0, 0, 0, 0.75) 0px 0px 0px 1px",
    "rgb(192, 120, 80) 0px 0px 0px 1px inset",
    "rgba(75, 94, 120, 0.8) 0px 0px 10px 0px inset"
  ]
};

export default theme;
