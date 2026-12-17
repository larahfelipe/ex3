/**
 * Loads the `.env` in the working directory, if there is one. A variable the
 * environment already defines wins over the file, so what the container or the
 * shell sets is never replaced by a file left in the mounted code.
 */
export const loadLocalEnvFile = () => {
  try {
    process.loadEnvFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
};
