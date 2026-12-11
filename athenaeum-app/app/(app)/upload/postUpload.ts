export type UploadProgress =
  | { phase: "preparing" }
  | { phase: "sending"; percent?: number }
  | { phase: "saving" };

export function postUpload(
  body: FormData,
  token: string,
  onProgress: (progress: UploadProgress) => void,
) {
  return new Promise<{ status: number; data: unknown }>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/resources/upload");
    request.responseType = "json";
    request.timeout = 120_000;
    request.setRequestHeader("Authorization", `Bearer ${token}`);

    request.upload.onprogress = (event) => {
      const percent = event.lengthComputable && event.total > 0
        ? Math.min(99, Math.floor((event.loaded / event.total) * 100))
        : undefined;
      onProgress({ phase: "sending", percent });
    };
    request.upload.onload = () => onProgress({ phase: "saving" });
    request.onload = () => resolve({ status: request.status, data: request.response });
    request.onerror = request.ontimeout = request.onabort = () =>
      reject(new Error("The upload response was unavailable."));

    onProgress({ phase: "sending" });
    request.send(body);
  });
}
