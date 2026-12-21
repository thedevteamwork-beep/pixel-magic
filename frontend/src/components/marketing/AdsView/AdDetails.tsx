import { cssAspectRatio } from "@/helpers/studio";
import { Modal } from "@/ui/Modal";
import type { AdCard } from "@/lib/marketing/ads";
import styles from "./main.module.css";

type AdDetailsProps = { card: AdCard | null; onClose: () => void };

function settingsOf(card: AdCard): [string, string][] {
  const { data } = card.ad;
  const rows: [string, string | undefined][] = [
    ["Model", data.model],
    ["Length", data.duration ? `${data.duration} s` : undefined],
    ["Shape", data.aspectRatio],
    ["Quality", data.resolution],
    ["Sound", data.audio === undefined ? undefined : data.audio ? "On" : "Off"],
    ["Style", data.format],
    ["Hook", data.hook?.title],
    ["Setting", data.setting?.title],
  ];
  return rows.filter((row): row is [string, string] => !!row[1]);
}

/** The user's prompt, the prompt that was written from it, and the settings of one ad. */
export function AdDetails({ card, onClose }: AdDetailsProps) {
  const written = card?.job?.input.prompt;
  return (
    <Modal open={card !== null} onClose={onClose} title="Ad details" className={styles.details}>
      {card && (
        <div className={styles.detailsBody}>
          {card.videoUrl && (
            <video
              className={styles.detailsVideo}
              src={card.videoUrl}
              style={{ aspectRatio: cssAspectRatio(card.aspectRatio) }}
              controls
              playsInline
              preload="metadata"
              aria-label={card.title}
            />
          )}
          <section>
            <h3>Your prompt</h3>
            <p>{card.ad.data.userPrompt || "No prompt."}</p>
          </section>
          {typeof written === "string" && written && (
            <section>
              <h3>Written prompt</h3>
              <p>{written}</p>
            </section>
          )}
          <section>
            <h3>Settings</h3>
            <dl className={styles.settings}>
              {settingsOf(card).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </Modal>
  );
}
