// @ts-nocheck (código do Nyx UI, nyxui.com, mantido como veio)
"use client";

import { ShuffleLoader } from "@/components/nyx/shuffle-loader";

export const ShuffleLoaderDemo = () => {
  return (
    <div className="grid h-72 w-full place-content-center rounded-xl bg-neutral-950 p-4">
      <ShuffleLoader />
    </div>
  );
};
