export interface VersionRef {
  version: string;
  sent: boolean;
}

export function parseVersion(v: string): [number, number] {
  const m = /^(\d+)\.(\d+)$/.exec(v);
  if (!m) throw new Error(`Invalid version ${v}`);
  return [Number(m[1]), Number(m[2])];
}

/**
 * v1.0 is the first submitted or generated version. Changes before sending create
 * v1.1, v1.2. Once a version has been sent, the next change creates the next major (v2.0).
 */
export function nextVersion(versions: VersionRef[]): string {
  if (versions.length === 0) return "1.0";
  const last = versions[versions.length - 1];
  const [major, minor] = parseVersion(last.version);
  const anySentInMajor = versions.some((v) => parseVersion(v.version)[0] === major && v.sent);
  return anySentInMajor ? `${major + 1}.0` : `${major}.${minor + 1}`;
}

export function compareVersions(a: string, b: string): number {
  const [am, an] = parseVersion(a);
  const [bm, bn] = parseVersion(b);
  return am - bm || an - bn;
}
