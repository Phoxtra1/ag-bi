export type InstallEnvironment = {
  standalone: boolean;
  windowControlsOverlay: boolean;
  iosStandalone: boolean;
};

/** Installed apps must never be offered another installation prompt. */
export function isInstalledEnvironment(environment: InstallEnvironment) {
  return environment.standalone || environment.windowControlsOverlay || environment.iosStandalone;
}
