// Multi-crop Growing Degree Unit engine
export type CropType = "maize" | "common_beans" | "green_grams";
export type VarietyType = "early" | "medium" | "late" | "determinate_bush" | "indeterminate";

export interface GrowthStage {
  stage: string;
  name: string;
  minGdu: number;
  maxGdu: number;
  description: string;
}

export interface CropProfile {
  cropType: CropType;
  label: string;
  baseTemp: number;
  maxTempCap: number;
  stages: GrowthStage[];
}

const withRanges = (rows: Array<Omit<GrowthStage, "maxGdu"> & { maxGdu?: number }>, fallbackMax = 99999): GrowthStage[] =>
  rows.map((row, index) => ({
    ...row,
    maxGdu: row.maxGdu ?? (rows[index + 1]?.minGdu ?? fallbackMax),
  }));

export const CROP_PROFILES: Record<CropType, CropProfile> = {
  maize: {
    cropType: "maize",
    label: "Maize",
    baseTemp: 10,
    maxTempCap: 30,
    stages: withRanges([
      { stage: "VE", name: "Emergence", minGdu: 60, description: "Seed germination and emergence" },
      { stage: "V2", name: "Two Leaves", minGdu: 110, description: "Second leaf collar visible" },
      { stage: "V6", name: "Six Leaves", minGdu: 265, description: "Rapid vegetative growth" },
      { stage: "V10", name: "Ten Leaves", minGdu: 410, description: "Ear shoot development" },
      { stage: "VT", name: "Tasseling", minGdu: 630, description: "Tassel fully emerged" },
      { stage: "R1", name: "Silking", minGdu: 800, description: "Silks visible, pollination" },
      { stage: "R3", name: "Milk", minGdu: 1040, description: "Kernels at milk stage" },
      { stage: "R5", name: "Dent", minGdu: 1280, description: "Kernels denting" },
      { stage: "R6", name: "Maturity", minGdu: 1500, description: "Black layer formed, ready for harvest" },
    ]),
  },
  common_beans: {
    cropType: "common_beans",
    label: "Legume - Common Beans",
    baseTemp: 10,
    maxTempCap: 30,
    stages: withRanges([
      { stage: "VE", name: "Emergence", minGdu: 60, description: "Seedling emergence" },
      { stage: "VC", name: "Cotyledon", minGdu: 105, description: "Cotyledons unfolded" },
      { stage: "V1", name: "First Trifoliolate", minGdu: 165, description: "First trifoliolate leaf visible" },
      { stage: "V3-V4", name: "Vegetative", minGdu: 330, description: "Third to fourth node vegetative growth" },
      { stage: "R1", name: "Flowering", minGdu: 500, description: "First open flower" },
      { stage: "R3", name: "Podding", minGdu: 630, description: "Early pod formation" },
      { stage: "R5", name: "Seed Fill", minGdu: 800, description: "Seeds beginning to fill pods" },
      { stage: "R7", name: "Physiological Maturity", minGdu: 1025, description: "Pods beginning to dry" },
      { stage: "R8", name: "Harvest Maturity", minGdu: 1150, description: "Dry and ready for harvest" },
    ]),
  },
  green_grams: {
    cropType: "green_grams",
    label: "Legume - Green Grams",
    baseTemp: 10,
    maxTempCap: 35,
    stages: withRanges([
      { stage: "VE", name: "Emergence", minGdu: 55, description: "Seedling emergence" },
      { stage: "VC", name: "Cotyledon", minGdu: 95, description: "Cotyledons unfolded" },
      { stage: "V1", name: "First Trifoliolate", minGdu: 150, description: "First trifoliolate leaf visible" },
      { stage: "V3-V4", name: "Vegetative", minGdu: 300, description: "Third to fourth node vegetative growth" },
      { stage: "R1", name: "Flowering", minGdu: 460, description: "First open flower" },
      { stage: "R3", name: "Podding", minGdu: 590, description: "Early pod formation" },
      { stage: "R5", name: "Seed Fill", minGdu: 760, description: "Seeds beginning to fill pods" },
      { stage: "R7", name: "Physiological Maturity", minGdu: 950, description: "Pods beginning to dry" },
      { stage: "R8", name: "Harvest Maturity", minGdu: 1050, description: "Dry and ready for harvest" },
    ]),
  },
};

export const normalizeCropType = (value?: string | null): CropType => {
  if (value === "common_beans" || value === "beans") return "common_beans";
  if (value === "green_grams" || value === "mungbeans") return "green_grams";
  return "maize";
};

export const getCropProfile = (cropType?: string | null) => CROP_PROFILES[normalizeCropType(cropType)];

export const calculateDailyGDU = (
  tempMax: number,
  tempMin: number,
  cropType: CropType | string = "maize",
): number => {
  const profile = getCropProfile(cropType);
  const cappedMax = Math.min(tempMax, profile.maxTempCap);
  const gdu = ((cappedMax + tempMin) / 2) - profile.baseTemp;
  return Math.max(0, gdu);
};

export const GDU_STAGES = CROP_PROFILES.maize.stages;
export const BASE_TEMP = CROP_PROFILES.maize.baseTemp;
export const MAX_TEMP_CAP = CROP_PROFILES.maize.maxTempCap;

export const getGrowthStage = (accumulatedGdu: number, cropType: CropType | string = "maize"): GrowthStage => {
  const stages = getCropProfile(cropType).stages;
  for (let i = stages.length - 1; i >= 0; i--) {
    if (accumulatedGdu >= stages[i].minGdu) return stages[i];
  }
  return stages[0];
};

export const getNextStage = (accumulatedGdu: number, cropType: CropType | string = "maize"): GrowthStage | null => {
  const stages = getCropProfile(cropType).stages;
  const current = getGrowthStage(accumulatedGdu, cropType);
  const index = stages.findIndex((stage) => stage.stage === current.stage);
  return index < stages.length - 1 ? stages[index + 1] : null;
};

export const getStageProgress = (accumulatedGdu: number, cropType: CropType | string = "maize"): number => {
  const stage = getGrowthStage(accumulatedGdu, cropType);
  const range = stage.maxGdu - stage.minGdu;
  if (range <= 0) return 100;
  return Math.min(100, Math.max(0, ((accumulatedGdu - stage.minGdu) / range) * 100));
};

export const getDaysSincePlanting = (plantingDate: Date | string): number => {
  const planting = new Date(plantingDate);
  const today = new Date();
  const diffTime = today.getTime() - planting.getTime();
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
};

export const getTasksForStage = (stage: string, cropType: CropType | string = "maize"): string[] => {
  const crop = normalizeCropType(cropType);
  const tasksByCrop: Record<CropType, Record<string, string[]>> = {
    maize: {
      VE: ["Monitor emergence", "Check plant stand uniformity", "Scout cutworms"],
      V2: ["Check seedling diseases", "Confirm spacing", "Plan first fertilizer"],
      V6: ["Scout for fall armyworm", "Complete critical weed control", "Check nitrogen status"],
      V10: ["Scout for fall armyworm and borers", "Monitor ear shoot development", "Maintain adequate moisture"],
      VT: ["Maintain maximum pollination moisture", "Scout tassel and ear pests", "Avoid field stress"],
      R1: ["Ensure good pollination conditions", "Control silk-feeding insects", "Maintain irrigation"],
      R3: ["Monitor grain fill", "Scout ear rots", "Maintain soil moisture"],
      R5: ["Check grain moisture", "Scout storage and field pests", "Finalize harvest logistics"],
      R6: ["Harvest at suitable moisture", "Dry grain safely", "Prepare grain storage"],
    },
    common_beans: {
      VE: ["Check emergence and seedling stand", "Scout bean flies", "Avoid waterlogging"],
      VC: ["Inspect cotyledons", "Scout damping-off", "Conserve soil moisture"],
      V1: ["Check first trifoliolate leaves", "Apply starter nutrients if deficient", "Control weeds early"],
      "V3-V4": ["Scout aphids and leafminers", "Support even crop stand", "Top-dress nitrogen only if advised"],
      R1: ["Monitor flowering", "Scout flower thrips", "Maintain irrigation during bloom"],
      R3: ["Inspect pod set", "Scout pod borers", "Avoid moisture stress"],
      R5: ["Monitor seed fill", "Scout rust and angular leaf spot", "Keep irrigation consistent"],
      R7: ["Begin maturity checks", "Reduce irrigation", "Plan harvest and drying"],
      R8: ["Harvest dry pods", "Dry seeds safely", "Sort and store for post-harvest protection"],
    },
    green_grams: {
      VE: ["Check emergence", "Scout seedlings", "Avoid waterlogging"],
      VC: ["Inspect cotyledons", "Scout bean flies", "Conserve moisture"],
      V1: ["Check first trifoliolate leaves", "Control weeds early", "Assess plant stand"],
      "V3-V4": ["Scout aphids and leafminers", "Check soil moisture", "Assess nutrient status"],
      R1: ["Monitor flowering", "Scout thrips", "Maintain bloom moisture"],
      R3: ["Inspect pod formation", "Scout pod borers", "Avoid moisture stress"],
      R5: ["Monitor seed fill", "Scout powdery mildew and rust", "Maintain irrigation if needed"],
      R7: ["Begin maturity checks", "Reduce irrigation", "Prepare harvesting"],
      R8: ["Harvest dry pods", "Dry seeds safely", "Store in cool dry conditions"],
    },
  };
  return tasksByCrop[crop][stage] || ["Monitor crop health", "Scout pests and diseases", "Maintain appropriate moisture"];
};