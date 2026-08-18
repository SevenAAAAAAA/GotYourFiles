import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import path from "node:path";

const PROJECT_ROOT = process.cwd();
const LOCAL_CONFIG_PATH = path.join(PROJECT_ROOT, "lib", "projects.config.json");
const EXAMPLE_CONFIG_PATH = path.join(PROJECT_ROOT, "lib", "projects.config.example.json");

/**
 * 项目根路径的部署基准目录。
 * 配置里的 link 支持两种写法：
 * - 绝对路径（老配置，兼容）；
 * - 相对路径（推荐），会解析到 PROJECTS_BASE_DIR 下。
 * 部署者用符号链接或真实目录把工程放进 data/ 即可，换机器不用改配置。
 */
const PROJECTS_BASE_DIR = process.env.PROJECTS_BASE_DIR ?? path.join(PROJECT_ROOT, "data");

export function resolveProjectLink(link: string): string {
  if (path.isAbsolute(link)) {
    return link;
  }
  return path.resolve(PROJECTS_BASE_DIR, link);
}

export type ProjectEntry = {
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
  projectsZh: ProjectEntry[];
  projectsEn: ProjectEntry[];
  directoryEntryIgnoreRules: DirectoryEntryIgnoreRules;
  site: SiteConfig;
};

function ensureLocalConfig(): void {
  if (existsSync(LOCAL_CONFIG_PATH)) {
    return;
  }
  if (existsSync(EXAMPLE_CONFIG_PATH)) {
    copyFileSync(EXAMPLE_CONFIG_PATH, LOCAL_CONFIG_PATH);
  } else {
    const defaultConfig: ProjectDataConfig = {
      projectsZh: [],
      projectsEn: [],
      directoryEntryIgnoreRules: {
        exactNames: ["Thumbs.db", "desktop.ini"],
        startsWith: ["."],
      },
      site: {
        zh: {
          siteName: "GotYourFiles",
          ownerName: "GotYourFiles",
          heroTagline: "局域网文件分享站：浏览、打包下载、一键分发。",
        },
        en: {
          siteName: "GotYourFiles",
          ownerName: "GotYourFiles",
          heroTagline: "LAN file sharing: browse, package, and distribute with one link.",
        },
        links: {
          email: "mailto:your.email@example.com",
          github: "https://github.com/",
          linkedin: "https://www.linkedin.com/",
        },
      },
    };
    writeFileSync(LOCAL_CONFIG_PATH, JSON.stringify(defaultConfig, null, 2), "utf8");
  }
}

function loadConfigFromDisk(): ProjectDataConfig {
  const raw = readFileSync(LOCAL_CONFIG_PATH, "utf8");
  return JSON.parse(raw) as ProjectDataConfig;
}

export function getProjectConfig(): ProjectDataConfig {
  ensureLocalConfig();
  return loadConfigFromDisk();
}

export function setProjectConfig(config: ProjectDataConfig): void {
  writeFileSync(LOCAL_CONFIG_PATH, JSON.stringify(config, null, 2), "utf8");
}

export function reloadConfig(): ProjectDataConfig {
  ensureLocalConfig();
  return loadConfigFromDisk();
}
