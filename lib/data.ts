export type Project = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  link: string;
};

export type DirectoryEntryIgnoreRules = {
  exactNames: string[];
  startsWith: string[];
};

export type SiteLocale = {
  siteName: string;
  ownerName: string;
  heroTagline: string;
};

export type SiteLinks = {
  email: string;
  github: string;
  linkedin: string;
};

export type SiteConfig = {
  zh: SiteLocale;
  en: SiteLocale;
  links: SiteLinks;
};

export type ProjectDataConfig = {
  projectsZh: Project[];
  projectsEn: Project[];
  directoryEntryIgnoreRules: DirectoryEntryIgnoreRules;
  site: SiteConfig;
};

export const defaultSiteZh: SiteLocale = {
  siteName: "GotYourFiles",
  ownerName: "GotYourFiles",
  heroTagline: "局域网文件分享站：浏览、打包下载、一键分发。",
};

export const defaultSiteEn: SiteLocale = {
  siteName: "GotYourFiles",
  ownerName: "GotYourFiles",
  heroTagline: "LAN file sharing: browse, package, and distribute with one link.",
};

export const defaultSiteLinks: SiteLinks = {
  email: "mailto:your.email@example.com",
  github: "https://github.com/",
  linkedin: "https://www.linkedin.com/",
};

export const defaultDirectoryEntryIgnoreRules: DirectoryEntryIgnoreRules = {
  exactNames: ["Thumbs.db", "desktop.ini"],
  startsWith: ["."],
};

export const projectsZh: Project[] = [];
export const projectsEn: Project[] = [];
export const directoryEntryIgnoreRules = defaultDirectoryEntryIgnoreRules;
export const siteZh = defaultSiteZh;
export const siteEn = defaultSiteEn;
export const siteLinks = defaultSiteLinks;

export function shouldIgnoreDirectoryEntry(name: string) {
  return (
    directoryEntryIgnoreRules.exactNames.includes(name) ||
    directoryEntryIgnoreRules.startsWith.some((prefix) => name.startsWith(prefix))
  );
}
