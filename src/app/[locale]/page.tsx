import { Heading, Text } from "@radix-ui/themes";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ReactNode } from "react";
import { Dashboard } from "@/components/dashboard/dashboard";
import { DownloadSnapshotButton } from "@/components/dashboard/downloadSnapshotButton";
import { FirebaseConstants } from "@/firebase/firebase-constants";
import {
  firebaseStorageDownloadFile,
  firebaseStorageGetSnapshotTotals,
  firebaseStorageListDashboardFiles,
} from "@/firebase/firebase-utils";
import {
  parseCompareParam,
  parseSnapshotFiles,
  parseSnapshotPayload,
  resolveComparison,
} from "@/lib/snapshots";
import { SnapshotComparison } from "@/models/dashboard-data";
import { GlobalSummary } from "@/models/firestore/global-summary/global-summary";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// Revalidate the page every 12 hours
export const revalidate = 43200;

const dashboardDataFolder =
  FirebaseConstants.buckets.auroraDashboard.folders.dashboardData.name;

/**
 * Loads the selected snapshot (`?file=`, newest by default) and the totals of
 * the comparison snapshot (`?compare=`, 28 days earlier by default).
 */
const HomePage = async ({
  params,
  searchParams,
}: Props): Promise<ReactNode> => {
  const { locale } = await params;
  const { file, compare } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations();

  const snapshots = parseSnapshotFiles(
    (await firebaseStorageListDashboardFiles(dashboardDataFolder)) ?? [],
  );
  const requestedFile = Array.isArray(file) ? file[0] : file;
  const selected = requestedFile
    ? snapshots.find((snapshot) => snapshot.file === requestedFile)
    : snapshots[snapshots.length - 1];

  if (!selected) {
    return <div>{t("error.notFound.title")}</div>;
  }

  let globalSummaryData: GlobalSummary | undefined;
  try {
    globalSummaryData = parseSnapshotPayload(
      await firebaseStorageDownloadFile(selected.file, dashboardDataFolder),
      selected.date,
    );
  } catch (error) {
    console.error(error);
  }

  if (!globalSummaryData) {
    return <div>{t("error.notFound.title")}</div>;
  }

  const compareSelection = parseCompareParam(compare);
  const resolution = resolveComparison(snapshots, selected, compareSelection);
  let comparison: SnapshotComparison;

  if (resolution.status === "ok") {
    try {
      const totals = await firebaseStorageGetSnapshotTotals(
        resolution.snapshot.file,
        resolution.snapshot.date,
      );
      comparison = {
        status: "ok",
        date: totals.date,
        requestedDay: resolution.requestedDay,
        countries: totals.countries,
      };
    } catch (error) {
      console.error(error);
      comparison = { status: "unavailable" };
    }
  } else {
    comparison = { status: resolution.status };
  }

  return (
    <div>
      <Heading as="h1" className="mb-6">
        {t("dashboard.main.title")}
      </Heading>

      <Dashboard
        globalSummaryData={globalSummaryData}
        snapshots={snapshots}
        compareSelection={compareSelection}
        comparison={comparison}
      />

      <div className="mt-6 flex flex-col items-center gap-3 text-center">
        <DownloadSnapshotButton globalSummaryData={globalSummaryData} />
        <Text className="text-sm italic text-muted-foreground">
          {t("dashboard.main.description")}
        </Text>
      </div>
    </div>
  );
};

export default HomePage;
