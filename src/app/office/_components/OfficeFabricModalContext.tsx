"use client";



import {

  createContext,

  useCallback,

  useContext,

  useRef,

  useState,

  type ReactNode,

} from "react";

import type { FabricResponse } from "@/types/fabric";

import { ManageFabricsModal } from "./ManageFabricsModal";



export type FabricListUpdateHandler = (list: FabricResponse[]) => void;



export type OpenManageFabricsOptions = {

  onUpdated?: FabricListUpdateHandler;

};



type OfficeFabricModalContextValue = {

  openManageFabrics: (

    options?: OpenManageFabricsOptions | FabricListUpdateHandler

  ) => void;

};



const OfficeFabricModalContext =

  createContext<OfficeFabricModalContextValue | null>(null);



export function OfficeFabricModalProvider({ children }: { children: ReactNode }) {

  const [open, setOpen] = useState(false);

  const onUpdatedRef = useRef<FabricListUpdateHandler | undefined>(undefined);



  const openManageFabrics = useCallback(

    (options?: OpenManageFabricsOptions | FabricListUpdateHandler) => {

      if (typeof options === "function") {

        onUpdatedRef.current = options;

      } else {

        onUpdatedRef.current = options?.onUpdated;

      }

      setOpen(true);

    },

    []

  );



  const close = useCallback(() => {

    setOpen(false);

    onUpdatedRef.current = undefined;

  }, []);



  const handleFabricsChange = useCallback((list: FabricResponse[]) => {

    onUpdatedRef.current?.(list);

  }, []);



  const value: OfficeFabricModalContextValue = { openManageFabrics };



  return (

    <OfficeFabricModalContext.Provider value={value}>

      {children}

      <ManageFabricsModal

        open={open}

        onClose={close}

        onFabricsChange={handleFabricsChange}

      />

    </OfficeFabricModalContext.Provider>

  );

}



export function useOfficeFabricModal(): OfficeFabricModalContextValue {

  const ctx = useContext(OfficeFabricModalContext);

  if (!ctx) {

    throw new Error(

      "useOfficeFabricModal must be used within OfficeFabricModalProvider"

    );

  }

  return ctx;

}

