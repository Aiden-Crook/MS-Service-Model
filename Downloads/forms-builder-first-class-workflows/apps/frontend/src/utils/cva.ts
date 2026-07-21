import { clsx, type ClassValue } from './clsx';

export type VariantProps<T extends (...args: any) => any> = T extends (
  props: infer P
) => any
  ? P extends { className?: any; class?: any }
    ? Omit<P, 'className' | 'class'>
    : P
  : never;

export interface VariantDefinitions {
  [variantName: string]: {
    [variantValue: string]: string;
  };
}

export interface CvaOptions {
  variants?: VariantDefinitions;
  defaultVariants?: Record<string, string>;
}

export function cva(base: string, options: CvaOptions = {}) {
  const { variants = {}, defaultVariants = {} } = options;

  return (props: Record<string, unknown> = {}) => {
    const className = (props as { className?: string }).className;
    const { className: _ignored, ...restProps } = props;

    const variantClasses: ClassValue[] = [];

    for (const [variantName, variantOptions] of Object.entries(variants)) {
      const variantValue = restProps[variantName] ?? defaultVariants[variantName];

      if (variantValue && typeof variantValue === 'string') {
        const classes = variantOptions[variantValue];
        if (classes) {
          variantClasses.push(classes);
        }
      }
    }

    return clsx(base, ...variantClasses, className);
  };
}
