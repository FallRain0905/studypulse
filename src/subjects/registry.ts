import type { LucideIcon } from 'lucide-react';
import { Atom, Droplets, Flame, FlaskConical, Sigma } from 'lucide-react';
import youcengManifest from '../data/youceng/subject.json';
import youcengChapters from '../data/youceng/chapters.json';
import linalgManifest from '../data/linalg/subject.json';
import linalgChapters from '../data/linalg/chapters.json';
import regongManifest from '../data/regong/subject.json';
import regongChapters from '../data/regong/chapters.json';
import dahuaManifest from '../data/dahua/subject.json';
import dahuaChapters from '../data/dahua/chapters.json';
import fluidManifest from '../data/fluid/subject.json';
import fluidChapters from '../data/fluid/chapters.json';
import type { CourseSubjectId } from '../types';

export interface CourseSubjectMeta {
  id: CourseSubjectId;
  name: string;
  shortName: string;
  tagline: string;
  icon: LucideIcon;
  accent: string;
  storageKey: string;
  hasPapers: boolean;
  chapterCount: number;
}

/** 接入统一科目框架的科目清单；数据入口见 src/data/<id>/index.ts。 */
export const COURSE_SUBJECTS: CourseSubjectMeta[] = [
  {
    id: 'youceng',
    name: youcengManifest.name,
    shortName: youcengManifest.shortName,
    tagline: '储层流体、岩石物性与多相渗流，按章读教案，对照解析复盘。',
    icon: FlaskConical,
    accent: youcengManifest.accent,
    storageKey: youcengManifest.storageKey,
    hasPapers: youcengManifest.modules.papers,
    chapterCount: youcengChapters.length,
  },
  {
    id: 'linalg',
    name: linalgManifest.name,
    shortName: linalgManifest.shortName,
    tagline: '行列式到二次型按题型精练，含 2007—2021 真题精编与整卷。',
    icon: Sigma,
    accent: linalgManifest.accent,
    storageKey: linalgManifest.storageKey,
    hasPapers: linalgManifest.modules.papers,
    chapterCount: linalgChapters.length,
  },
  {
    id: 'regong',
    name: regongManifest.name,
    shortName: regongManifest.shortName,
    tagline: '工程热力学与传热学，九章作业配套习题课精讲。',
    icon: Flame,
    accent: regongManifest.accent,
    storageKey: regongManifest.storageKey,
    hasPapers: regongManifest.modules.papers,
    chapterCount: regongChapters.length,
  },
  {
    id: 'dahua',
    name: dahuaManifest.name,
    shortName: dahuaManifest.shortName,
    tagline: '大学化学六章课件精读，含章末速查与例题。',
    icon: Atom,
    accent: dahuaManifest.accent,
    storageKey: dahuaManifest.storageKey,
    hasPapers: dahuaManifest.modules.papers,
    chapterCount: dahuaChapters.length,
  },
  {
    id: 'fluid',
    name: fluidManifest.name,
    shortName: fluidManifest.shortName,
    tagline: '物性、静力学到粘性管流七章精讲，配课堂练习与习题题集。',
    icon: Droplets,
    accent: fluidManifest.accent,
    storageKey: fluidManifest.storageKey,
    hasPapers: fluidManifest.modules.papers,
    chapterCount: fluidChapters.length,
  },
];

export const isCourseSubject = (id: string): id is CourseSubjectId =>
  COURSE_SUBJECTS.some(s => s.id === id);
