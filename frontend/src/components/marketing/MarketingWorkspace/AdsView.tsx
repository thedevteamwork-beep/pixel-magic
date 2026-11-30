import { FolderOpen } from "lucide-react";
import { cssAspectRatio } from "@/helpers/studio";
import { Button } from "@/ui/Button";
import { GenerationLoader } from "@/ui/GenerationLoader";
import { Media } from "@/ui/Media";
import type { MarketingAd } from "../MarketingContext";
import styles from "./main.module.css";

const NOT_STARTED = "This ad didn't start. Try again.";

type AdsViewProps = { ads: MarketingAd[]; onBrowse: () => void };

// A first, plain list of the ads made in this visit. My ads (Task 18) replaces it.
export function AdsView({ ads, onBrowse }: AdsViewProps) {
  if (ads.length === 0) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon} aria-hidden="true">
          <FolderOpen size={20} />
        </span>
        <strong>Nothing here yet</strong>
        <p>Your ads appear here.</p>
        <Button variant="outline" size="sm" onClick={onBrowse}>
          Browse templates
        </Button>
      </div>
    );
  }
  return (
    <ul className={styles.ads}>
      {ads.map((ad) => {
        const { job } = ad;
        const url = job?.status === "completed" ? job.outputs[0]?.url : undefined;
        const failed = !job || job.status === "failed";
        return (
          <li key={ad.projectId} className={styles.ad}>
            <div className={styles.adFrame} style={{ aspectRatio: cssAspectRatio(ad.data.aspectRatio ?? "9:16") }}>
              {url ? (
                <Media media={{ kind: "video", src: url, alt: ad.title }} fill />
              ) : failed ? (
                <p className={styles.adFailed}>{job?.error?.message ?? NOT_STARTED}</p>
              ) : (
                <>
                  <GenerationLoader />
                  <p className={styles.adStatus} role="status">
                    Creating your ad…
                  </p>
                </>
              )}
            </div>
            <p className={styles.adTitle}>{ad.title}</p>
          </li>
        );
      })}
    </ul>
  );
}
