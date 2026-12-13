// Keep the original command compatible. A bare invocation is read-only.
import("./demo/import.mjs")
  .then(({ seed }) => seed(process.argv.slice(2), process.env))
  .catch(error => {
    console.error("Academic demo:", error.message);
    process.exitCode = 1;
  });
