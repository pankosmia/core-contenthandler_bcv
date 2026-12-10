import { useEffect, useContext, useState, useRef } from "react";
import { getJson } from "pankosmia-lib/http";
import { doI18n } from "pankosmia-lib/i18n";
import { enqueueSnackbar } from "notistack";
import {
  currentProjectContext,
  bcvContext,
  debugContext,
  i18nContext,
  typographyContext,
  Header,
  AdvancedAppBar,
} from "pankosmia-rcl";
import { Box, Button } from "@mui/material";
import BcvNotesEditorMuncher from "../../components/bcvMuncher/muncher/Editor/BcvNotesEditorMuncher";
import BcvNotesViewerMuncher from "../../components/bcvMuncher/muncher/Viewer/BcvNotesViewerMuncher";
import BcvQuestionsViewerMuncher from "../../components/bcvMuncher/muncher/Viewer/BcvQuestionsViewerMuncher";
import WrapperNav from "../../components/bcvMuncher/wrapperMuncher/WrapperNav";
import BCVNavigation from "../../components/bcvMuncher/muncher/Navigation/BCVNavigation";
import SaveTsvButton from "../../components/bcvMuncher/muncher/Editor/EditorTools/SaveTsvButton";
import { useBCVNavigation } from "../../components/bcvMuncher/muncher/Navigation/BCVNavigationContext";

export default function MuncherTest() {
  const navigation = useBCVNavigation();
  const { bcvRef } = useContext(bcvContext);
  const { systemBcv } = useContext(bcvContext);
  const { debugRef } = useContext(debugContext);
  const { i18nRef } = useContext(i18nContext);
  const { typographyRef } = useContext(typographyContext);
  const { currentProjectRef } = useContext(currentProjectContext);
  const [currentBurrito, setCurrentBurrito] = useState(null);
  const [flavor, setFlavor] = useState();

  // Save button outside the editor
  const editorRef = useRef(null);
  const [modified, setModified] = useState(false);

  useEffect(() => {
    async function getSummary() {
      if (currentProjectRef.current) {
        const projectPath = `${currentProjectRef.current.source}/${currentProjectRef.current.organization}/${currentProjectRef.current.project}`;
        const fullMetadataResponse = await getJson(
          `/api/burrito/metadata/summary/${projectPath}`,
        );
        if (fullMetadataResponse.ok) {
          const entry = fullMetadataResponse.json;
          setCurrentBurrito([projectPath, entry]);
          setFlavor(entry.flavor);
        } else {
          enqueueSnackbar(
            `${doI18n("pages:core-translation_plan:error", i18nRef.current)}: ${fullMetadataResponse.status}`,
            { variant: "error" },
          );
        }
      }
    }

    getSummary();
  }, [currentProjectRef.current]);

  const metadata = currentBurrito && {
    local_path: currentBurrito[0],
    ...currentBurrito[1],
  };
  const handleCreate = () => {
    window.location.href =
      "/clients/core-contenthandler_translation_plan/#/createDocument/translationPlan?returnTypePage=munchertest";
  };
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <Box>
        <Header
          titleKey={"pages:core-contenthandler_bcv:titleMuncherTest"}
          currentId="content"
          requireNet={false}
        />
      </Box>
      <AdvancedAppBar
        navigation={
          metadata && (
            <BCVNavigation
              navigation={navigation}
              bcvRef={bcvRef}
              i18nRef={i18nRef}
              currentProjectRef={currentProjectRef}
              debugRef={debugRef}
            />
          )
        }
      />
      <Box
        sx={{
          paddingLeft: 2,
          paddingTop: 10,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        <WrapperNav
          flavor={["x-bcvnotes", "x-notes", "x-bcvquestions", "x-questions"]}
        />
        <SaveTsvButton
          onClick={() => editorRef.current?.save()}
          disabled={!modified}
        />
      </Box>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          flexDirection: "row",
          display: "flex",
        }}
      >
        {metadata && (flavor === "x-bcvnotes" || flavor === "x-notes") && (
          <Box sx={{ flex: 1, margin: 2 }}>
            <BcvNotesViewerMuncher
              metadata={metadata}
              debugRef={debugRef}
              systemBcv={systemBcv}
              i18nRef={i18nRef}
            />
          </Box>
        )}
        {metadata &&
          (flavor === "x-bcvquestions" || flavor === "x-questions") && (
            <Box sx={{ flex: 1, margin: 2 }}>
              <BcvQuestionsViewerMuncher
                metadata={metadata}
                debugRef={debugRef}
                systemBcv={systemBcv}
                i18nRef={i18nRef}
              />
            </Box>
          )}
        {metadata && (
          <Box sx={{ flex: 1, margin: 2 }}>
            <BcvNotesEditorMuncher
              ref={editorRef}
              onModifiedChange={setModified}
              showSaveButton={false}
              metadata={metadata}
              debugRef={debugRef}
              systemBcv={systemBcv}
              i18nRef={i18nRef}
              bcvRef={bcvRef}
              currentProjectRef={currentProjectRef}
              navigation={navigation}
              showNavigation={false}
            />
          </Box>
        )}
      </Box>
    </Box>
  );
}
