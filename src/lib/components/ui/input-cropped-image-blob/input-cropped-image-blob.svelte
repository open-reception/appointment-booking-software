<script lang="ts">
  import { browser } from "$app/env";
  import { Button } from "#lib/components/ui/button/index.ts";
  import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } from "#lib/components/ui/dialog/index.ts";
  import type { CropperImage } from "cropperjs";
  import { onDestroy } from "svelte";
  import type { HTMLInputAttributes } from "svelte/elements";
  import {
    ZoomIn,
    ZoomOut,
    MoveLeft,
    MoveUp,
    MoveRight,
    MoveDown,
    Trash,
  } from "@lucide/svelte/icons";
  import type { Component } from "svelte";
  import { Text } from "../typography";
  import { Input } from "../input";
  import { m } from "#i18n/messages.js";

  type Selection = {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  type CropperSelectionChangeEvent = CustomEvent<{
    detail: Selection;
  }>;
  type Matrix = [number, number, number, number, number, number];
  type CropperImageTransformEvent = CustomEvent<{
    detail: Matrix;
  }>;

  // Either a fixed output size, or only an aspect ratio (output keeps the source resolution).
  type CropSize =
    | { width: number; height: number; aspectRatio?: never }
    | { aspectRatio: number; width?: never; height?: never }
    | { width?: never; height?: never; aspectRatio?: never };

  type Props = Omit<HTMLInputAttributes, "type" | "files" | "width" | "height"> &
    CropSize & {
      FallbackIcon: Component;
      value?: string;
    };

  const DEFAULT_SIZE = 300;
  const QUALITIES = [0.92, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3];
  const DOWNSCALE_FACTOR = 0.85;
  const MAX_DOWNSCALE_STEPS = 8;

  let {
    FallbackIcon,
    value = $bindable(),
    width,
    height,
    aspectRatio,
    ...restProps
  }: Props = $props();

  const outputSize = $derived(
    width && height
      ? { width, height }
      : aspectRatio
        ? null
        : { width: DEFAULT_SIZE, height: DEFAULT_SIZE },
  );
  const ratio = $derived(outputSize ? outputSize.width / outputSize.height : aspectRatio!);

  let fileInput: HTMLInputElement;
  let imageElement: HTMLDivElement;
  let CropperClass: unknown = null;
  let cropperInstance: unknown = null;
  let cropperCanvas: HTMLCanvasElement | null = null;
  let cropperImage: HTMLElement | null = null;
  let cropperSelection: HTMLElement | null = null;
  let previewUrl = $state<string | null>(null);
  let dialogOpen = $state(false);

  const clearFileInput = () => {
    if (fileInput) {
      fileInput.value = "";
    }
  };

  const handleFileSelect = async (
    event: Event & { currentTarget: EventTarget & HTMLInputElement },
  ) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (file && file.type.startsWith("image/")) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      previewUrl = URL.createObjectURL(file);

      dialogOpen = true;

      if (browser) {
        const CropperModule = await import("cropperjs");
        CropperClass = CropperModule.default;
        setTimeout(() => {
          // @ts-expect-error types are not available
          cropperInstance = new CropperClass(imageElement, {
            template: `<cropper-canvas background class="w-full">
  <cropper-image style="width: 100%;" rotatable scalable skewable translatable></cropper-image>
  <cropper-shade theme-color="rgba(0, 0, 0, 0.35)"></cropper-shade>
  <cropper-handle action="select" plain></cropper-handle>
  <cropper-selection initial-coverage="0.5" aspect-ratio=${ratio} movable resizable keyboard>
    <cropper-grid role="grid" bordered covered theme-color="rgba(0, 0, 0, 0.5)"></cropper-grid>
    <cropper-crosshair centered theme-color="rgba(0, 0, 0, 0.5)"></cropper-crosshair>
    <cropper-handle action="move" theme-color="rgba(255, 255, 255, 0)"></cropper-handle>
    <cropper-handle action="ne-resize" theme-color="rgba(0, 0, 0, 0.85)"></cropper-handle>
    <cropper-handle action="nw-resize" theme-color="rgba(0, 0, 0, 0.85)"></cropper-handle>
    <cropper-handle action="se-resize" theme-color="rgba(0, 0, 0, 0.85)"></cropper-handle>
    <cropper-handle action="sw-resize" theme-color="rgba(0, 0, 0, 0.85)"></cropper-handle>
  </cropper-selection>
</cropper-canvas>`,
          });

          // @ts-expect-error types are not available
          cropperCanvas = cropperInstance.getCropperCanvas();
          // @ts-expect-error types are not available
          cropperImage = cropperInstance.getCropperImage();
          // @ts-expect-error types are not available
          cropperSelection = cropperInstance.getCropperSelection();

          setTimeout(() => {
            cropperSelection?.addEventListener("change", (e) =>
              onCropperSelectionChange(e as CropperSelectionChangeEvent),
            );
            cropperImage?.addEventListener("transform", (e) =>
              onCropperImageTransform(e as CropperImageTransformEvent),
            );
          }, 100);
        }, 100);
      }
    }
  };

  const onCropperSelectionChange = (event: CropperSelectionChangeEvent) => {
    if (!cropperCanvas || !cropperImage || !cropperSelection) return;

    const cropperCanvasRect = cropperCanvas.getBoundingClientRect();
    // @ts-expect-error somehow types are read incorrectly
    const selection = event.detail as Selection;
    const cropperImageRect = cropperImage.getBoundingClientRect();
    const maxSelection = {
      x: cropperImageRect.left - cropperCanvasRect.left,
      y: cropperImageRect.top - cropperCanvasRect.top,
      width: cropperImageRect.width,
      height: cropperImageRect.height,
    };

    if (
      selection.x < maxSelection.x ||
      selection.y < maxSelection.y ||
      selection.x + selection.width > maxSelection.x + maxSelection.width ||
      selection.y + selection.height > maxSelection.y + maxSelection.height
    ) {
      event.preventDefault();
    }
  };

  const onCropperImageTransform = (event: CropperImageTransformEvent) => {
    if (!cropperCanvas || !cropperImage || !cropperSelection) return;

    const cropperImageClone = cropperImage.cloneNode() as CropperImage;
    // @ts-expect-error somehow types are read incorrectly
    cropperImageClone.style.transform = `matrix(${event.detail.matrix.join(", ")})`;
    cropperImageClone.style.opacity = "0";
    cropperCanvas.appendChild(cropperImageClone);
    const cropperImageRect = cropperImageClone.getBoundingClientRect();
    cropperCanvas.removeChild(cropperImageClone);
    const selection = cropperSelection.getBoundingClientRect();
    const maxSelection = {
      x: cropperImageRect.left,
      y: cropperImageRect.top,
      width: cropperImageRect.width,
      height: cropperImageRect.height,
    };

    if (
      selection.x < maxSelection.x ||
      selection.y < maxSelection.y ||
      selection.x + selection.width > maxSelection.x + maxSelection.width ||
      selection.y + selection.height > maxSelection.y + maxSelection.height
    ) {
      event.preventDefault();
    }
  };

  const handleCrop = async () => {
    if (!cropperSelection || !cropperImage) return;

    let size = outputSize;
    if (!size) {
      // Keep the source resolution: convert the displayed selection size back to image pixels.
      // @ts-expect-error types are not available
      const [scale] = cropperImage.$getTransform() as Matrix;
      // @ts-expect-error types are not available
      size = { width: Math.round(cropperSelection.width / scale), height: 0 };
    }
    // @ts-expect-error types are not here
    const canvas: HTMLCanvasElement = await cropperSelection.$toCanvas({
      width: size.width,
      height: size.height || undefined,
    });

    const encoded = await encodeWithinLimit(canvas, !!outputSize);
    if (!encoded) return;
    value = encoded;
    dialogOpen = false;
  };

  const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  const scaleCanvas = (source: HTMLCanvasElement, factor: number, background?: string) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.width * factor));
    canvas.height = Math.max(1, Math.round(source.height * factor));
    const context = canvas.getContext("2d")!;
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  };

  const dataUrlLength = (blob: Blob) => Math.ceil(blob.size / 3) * 4 + blob.type.length + 13;

  const encodeWithinLimit = async (source: HTMLCanvasElement, keepSize: boolean) => {
    const supportsWebp = (await canvasToBlob(source, "image/webp", 0.9))?.type === "image/webp";
    const type = supportsWebp ? "image/webp" : "image/jpeg";
    let canvas = supportsWebp ? source : scaleCanvas(source, 1, "#fff");
    let smallest: Blob | null = null;

    for (let step = 0; step <= (keepSize ? 0 : MAX_DOWNSCALE_STEPS); step++) {
      if (step > 0)
        canvas = scaleCanvas(canvas, DOWNSCALE_FACTOR, supportsWebp ? undefined : "#fff");
      for (const quality of QUALITIES) {
        const blob = await canvasToBlob(canvas, type, quality);
        if (!blob) continue;
        if (dataUrlLength(blob) <= 100_000) return blobToBase64(blob);
        if (!smallest || blob.size < smallest.size) smallest = blob;
      }
    }

    // Nothing fit the limit; return the smallest result and let the server validation report it.
    return smallest ? blobToBase64(smallest) : null;
  };

  function blobToBase64(blob: Blob): Promise<string | null> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = (e) => {
        console.error("Error reading blob as base64", e);
        reject(null);
      };
      reader.readAsDataURL(blob);
    });
  }

  const handleButtonAction = (type: "zoom-in" | "zoom-out" | "left" | "up" | "right" | "down") => {
    switch (type) {
      case "zoom-in":
        // @ts-expect-error types are not available
        cropperImage?.$zoom(0.1);
        break;
      case "zoom-out":
        // @ts-expect-error types are not available
        cropperImage?.$zoom(-0.1);
        break;
      case "left":
        // @ts-expect-error types are not available
        cropperImage?.$move(-1, 0);
        break;
      case "up":
        // @ts-expect-error types are not available
        cropperImage?.$move(0, -1);
        break;
      case "right":
        // @ts-expect-error types are not available
        cropperImage?.$move(1, 0);
        break;
      case "down":
        // @ts-expect-error types are not available
        cropperImage?.$move(0, 1);
        break;
    }
  };

  onDestroy(() => {
    cropperSelection?.removeEventListener("change", (e) =>
      onCropperSelectionChange(e as CropperSelectionChangeEvent),
    );
    cropperImage?.removeEventListener("transform", (e) =>
      onCropperImageTransform(e as CropperImageTransformEvent),
    );
  });
</script>

<div class="flex justify-start gap-3">
  <input
    bind:this={fileInput}
    type="file"
    accept="image/jpeg, image/png, image/gif, image/webp"
    class="hidden"
    onchange={handleFileSelect}
  />
  <div
    class="bg-muted border-lighter relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border-1"
  >
    {#if value}
      <Button
        size="xs"
        class="absolute top-1 right-1 cursor-pointer rounded-sm !px-1 py-1"
        onclick={() => {
          value = "";
          clearFileInput();
        }}
      >
        <Trash />
        <span class="sr-only">{m["components.inputCroppedImageBlob.remove"]()}</span>
      </Button>
      <img src={value} alt="Cropped version" class="h-full w-full" />
    {:else}
      <FallbackIcon class="text-muted-foreground size-10 stroke-1" />
    {/if}
  </div>
  <div class="mt-1 flex flex-col items-start">
    <Button style="sm" variant="ghost" class="px-2 py-1" onclick={() => fileInput?.click()}>
      {m["components.inputCroppedImageBlob.trigger"]()}
    </Button>
    <Text style="xs" color="medium" class="px-2">
      {m["components.inputCroppedImageBlob.description"]()}
    </Text>
  </div>
  <Input type="text" bind:value hidden {...restProps} />
</div>

<Dialog
  bind:open={dialogOpen}
  onOpenChangeComplete={() => {
    if (!dialogOpen) clearFileInput();
  }}
>
  <DialogContent class="sm:max-w-[425px]">
    <DialogHeader>
      <DialogTitle>
        {m["components.inputCroppedImageBlob.crop.title"]()}
      </DialogTitle>
    </DialogHeader>

    <div
      class="bg-muted relative flex min-h-[250px] w-full items-stretch overflow-hidden rounded-lg"
    >
      <img
        bind:this={imageElement}
        src={previewUrl}
        alt={m["components.inputCroppedImageBlob.crop.title"]()}
        class="hidden"
      />
    </div>
    <Text style="xs">{m["components.inputCroppedImageBlob.crop.description"]()}</Text>
    <div class="flex flex-col gap-0.5">
      <div class="flex items-center justify-center">
        <div class="flex flex-1 flex-col gap-3 px-4 pt-0 pb-6">
          <!-- 2. Scale Controls (Horizontal Zoom) -->
          <div class="grid h-11 w-full max-w-52 grid-cols-2 gap-2 self-center">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="rounded-lg"
              onclick={() => handleButtonAction("zoom-in")}
            >
              <ZoomIn class="size-4" />
              {m["components.inputCroppedImageBlob.crop.zoomIn"]()}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="rounded-lg"
              onclick={() => handleButtonAction("zoom-out")}
            >
              <ZoomOut class="size-4" />
              {m["components.inputCroppedImageBlob.crop.zoomOut"]()}
            </Button>
          </div>

          <div class="grid h-24 w-full max-w-47 grid-cols-3 grid-rows-2 gap-2 self-center">
            <!-- Row 1: Up-Arrow -->
            <Button
              type="button"
              variant="outline"
              class="col-start-2 rounded-lg border border-gray-400 active:bg-gray-200"
              size="xs"
              onclick={() => handleButtonAction("up")}
            >
              <MoveUp class="size-4 text-gray-600" />
              <span class="sr-only">{m["components.inputCroppedImageBlob.crop.moveUp"]()}</span>
            </Button>

            <!-- Row 2: Left-Arrow, Down-Arrow, Right-Arrow -->
            <Button
              type="button"
              variant="outline"
              class="col-start-1 rounded-lg border border-gray-400 active:bg-gray-200"
              size="xs"
              onclick={() => handleButtonAction("left")}
            >
              <MoveLeft class="size-4 text-gray-600" />
              <span class="sr-only">{m["components.inputCroppedImageBlob.crop.moveLeft"]()}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              class="rounded-lg border border-gray-400 active:bg-gray-200"
              size="xs"
              onclick={() => handleButtonAction("down")}
            >
              <MoveDown class="size-4 text-gray-600" />
              <span class="sr-only">{m["components.inputCroppedImageBlob.crop.moveDown"]()}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              class="rounded-lg border border-gray-400 active:bg-gray-200"
              size="xs"
              onclick={() => handleButtonAction("right")}
            >
              <MoveRight class="size-4 text-gray-600" />
              <span class="sr-only">{m["components.inputCroppedImageBlob.crop.moveRight"]()}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>

    <DialogFooter>
      <Button type="button" variant="outline" onclick={() => (dialogOpen = false)}>
        {m["components.inputCroppedImageBlob.crop.cancel"]()}
      </Button>
      <Button type="button" onclick={handleCrop}>
        {m["components.inputCroppedImageBlob.crop.apply"]()}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
