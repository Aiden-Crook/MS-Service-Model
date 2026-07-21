'use client';

import { createContext, useContext } from 'react';

export interface FormAccessContextType {
  formId?: string;
  versionId?: string;
  password?: string;
}

const FormAccessContext = createContext<FormAccessContextType>({});

export const useFormAccess = () => useContext(FormAccessContext);

export const FormAccessProvider = FormAccessContext.Provider;
