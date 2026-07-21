export type ClassValue = ClassArray | ClassDictionary | string | number | null | boolean | undefined;
type ClassArray = ClassValue[];
interface ClassDictionary {
  [key: string]: any;
}

function toVal(mix: ClassValue): string {
  let str = '';

  if (typeof mix === 'string' || typeof mix === 'number') {
    str += mix;
  } else if (typeof mix === 'object') {
    if (Array.isArray(mix)) {
      for (let k = 0; k < mix.length; k++) {
        if (mix[k]) {
          const y = toVal(mix[k]);
          if (y) {
            str && (str += ' ');
            str += y;
          }
        }
      }
    } else {
      for (const k in mix) {
        if (mix[k]) {
          str && (str += ' ');
          str += k;
        }
      }
    }
  }

  return str;
}

export function clsx(...inputs: ClassValue[]): string {
  let i = 0;
  let tmp: ClassValue;
  let str = '';
  const len = inputs.length;

  for (; i < len; i++) {
    tmp = inputs[i];
    if (tmp) {
      const y = toVal(tmp);
      if (y) {
        str && (str += ' ');
        str += y;
      }
    }
  }

  return str;
}
