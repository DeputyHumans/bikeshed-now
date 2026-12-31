// SPDX-License-Identifier: Apache-2.0
// The workspace around the team pages: the rail, and on a phone the drawer that holds it (SPEC §7, §13, §18).

import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "../../auth";
import { listMyDocs, listMyFolders, listMyTeams } from "../../firestore";
import { useIsSingleColumn } from "../../hooks/useMediaQuery";
import type { DocMeta, FolderMeta, TeamMeta } from "../../types";
import { FolderTree } from "../FolderTree";
import { Icon } from "../Icon";
import { useToast } from "../Toast";
import { useTeamArrival } from "./useTeamArrival";

export interface TeamRecords {
  /** Null until the first answer, which is not the same as none. */
  teams: TeamMeta[] | null;
  /** The server has answered for the teams, so one missing from them is not there. */
  settled: boolean;
  docs: DocMeta[] | null;
  folders: FolderMeta[] | null;
  me: string;
}

/** This account's teams, and the documents and folders that say what each was given. */
export function useTeamRecords(): TeamRecords {
  const { user, emailLower } = useAuth();
  const toast = useToast();
  const [teams, setTeams] = useState<TeamMeta[] | null>(null);
  const [settled, setSettled] = useState(false);
  const [docs, setDocs] = useState<DocMeta[] | null>(null);
  const [folders, setFolders] = useState<FolderMeta[] | null>(null);

  useEffect(() => {
    if (!emailLower) return;
    const failed = <T,>(set: (v: T[]) => void) => (err: Error) => {
      toast.error(err.message);
      set([]);
    };
    const stops = [
      listMyTeams(
        emailLower,
        (next, fromCache) => {
          setTeams(next);
          if (!fromCache) setSettled(true);
        },
        (err) => {
          failed(setTeams)(err);
          setSettled(true);
        },
      ),
      listMyDocs(emailLower, setDocs, failed(setDocs)),
      listMyFolders(emailLower, setFolders, failed(setFolders)),
    ];
    return () => stops.forEach((stop) => stop());
  }, [emailLower, toast]);

  useTeamArrival(teams, user?.uid, emailLower);
  return { teams, settled, docs, folders, me: emailLower ?? "" };
}

export function TeamsFrame({ folders, head, children }: { folders: FolderMeta[] | null; head: ReactNode; children: ReactNode }) {
  const singleColumn = useIsSingleColumn();
  const [drawer, setDrawer] = useState(false);
  return (
    <div className="workspace">
      <FolderTree folders={folders ?? []} currentFolderId={null} drawerOpen={drawer} page="teams" />
      {drawer ? <button type="button" className="drawer-scrim" aria-label="Close the folder list" onClick={() => setDrawer(false)} /> : null}
      <div className="workspace-main">
        <div className="workspace-head">{head}</div>
        {singleColumn ? (
          <div className="workspace-toolbar">
            <button type="button" className="btn btn-sm" aria-expanded={drawer} onClick={() => setDrawer((v) => !v)}>
              <Icon name="folder" size={15} /> Folders
            </button>
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}
