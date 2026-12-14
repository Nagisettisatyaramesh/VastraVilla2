"use client";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/** Compiles the cloth shaders in the background, so the page never freezes while the GPU driver works. Rendering starts afterwards. */
export function Precompile({ onDone }: { onDone: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let live = true;
    gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    gl.compileAsync(scene, camera).catch(() => {}).then(() => live && onDone());
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);
  return null;
}
