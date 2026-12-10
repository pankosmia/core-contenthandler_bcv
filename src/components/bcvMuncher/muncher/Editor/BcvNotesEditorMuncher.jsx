import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { Box, Typography, Tooltip, IconButton } from "@mui/material";
import { postEmpty, getText } from "pankosmia-lib/http";
import { doI18n } from "pankosmia-lib/i18n";
import { enqueueSnackbar } from "notistack";
import SaveTsvButton from "./EditorTools/SaveTsvButton";
import md5 from "md5";
import BCVNavigation from "../Navigation/BCVNavigation";
import sortIngredient from "../helpers/sortIngredient";
import saveTsvIngredient from "../helpers/saveTsvIngredient";
import LayoutIcon from "../layouts/LayoutIcon";
import AccordionTsv from "./EditorTools/AccordionTsv";
import { IconSettingSmall } from "../Navigation/IconSetting";

/**
 * Ref API (optional):
 *   ref.current.save()          -> Promise<boolean>
 *   ref.current.getIngredient() -> current rows of the loaded book
 *   ref.current.isModified()    -> boolean
 *
 * New optional props:
 *   showSaveButton   (default true)  render the built-in save button (when showNavigation is true)
 *   onModifiedChange (bool) => void  called when the saved/modified state flips
 */
const BcvNotesEditorMuncher = forwardRef(function BcvNotesEditorMuncher(
  {
    metadata,
    debugRef,
    systemBcv,
    i18nRef,
    bcvRef,
    currentProjectRef,
    navigation,
    showNavigation = true,
    showSaveButton = true,
    onModifiedChange,
  },
  ref,
) {
  const navigate = useNavigate();

  const {
    ingredient,
    setIngredient,
    md5Ingredient,
    setMd5Ingredient,
    currentReference,
    setCurrentReference,
    hiddenFields,
    setHiddenFields,
    pendingRef,
  } = navigation;
  const [currentChapter, setCurrentChapter] = useState("1");

  const localPath = metadata?.local_path;

  // Where the rows currently in `ingredient` come from (used for saving)
  const loadedSourceRef = useRef(null);
  // Always the latest values, so save() never uses a stale closure
  const ingredientRef = useRef(ingredient);
  ingredientRef.current = ingredient;
  const setMd5IngredientRef = useRef(setMd5Ingredient);
  setMd5IngredientRef.current = setMd5Ingredient;
  const savingRef = useRef(false);
  const editorContainerRef = useRef(null);

  useEffect(() => {
    if (!localPath || !systemBcv?.bookCode) return;
    let active = true;
    const bookCode = systemBcv.bookCode;
    const getAllData = async () => {
      const ingredientLink = `/api/burrito/ingredient/raw/${localPath}?ipath=${bookCode}.tsv`;
      const response = await getText(ingredientLink, debugRef.current);
      if (active && response.ok) {
        const allRows = response.text
          .split(/\r?\n+/g)
          .map((row) =>
            row.split("\t").map((field) => field.replace(/(\\n){2,}/g, "\n\n")),
          );
        const newIngredient = sortIngredient(allRows);
        loadedSourceRef.current = { localPath, bookCode };
        setIngredient(newIngredient);
        setMd5Ingredient(md5(JSON.stringify(newIngredient)));
      }
    };
    getAllData();
    return () => {
      active = false;
    };
  }, [localPath, systemBcv?.bookCode, debugRef]);

  const updateBcv = (rowN) => {
    const newCurrentRow = ingredient[rowN][0];
    const newCurrentRowCV = newCurrentRow.split(":");
    const chapter = newCurrentRowCV[0];
    const verseRange = newCurrentRowCV[1];
    const startVerse = verseRange.split("-")[0];
    const endVerseNum = verseRange.includes("-")
      ? verseRange.split("-")[1]
      : startVerse;
    //const rowData = ingredient[rowN];
    //const alignment = rowData[6] || "";
    if (newCurrentRow[0]) {
      if (newCurrentRowCV.length === 2) {
        postEmpty(
          `/api/navigation/bcv/${systemBcv["bookCode"]}/${chapter}/${startVerse}/${endVerseNum}`,
          debugRef.current /* ,
          alignment ? { alignment } : undefined */,
        );
      }
    }
  };

  const isModified = useMemo(() => {
    if (!md5Ingredient) return false;
    return md5(JSON.stringify(ingredient)) !== md5Ingredient;
  }, [ingredient, md5Ingredient]);
  const isModifiedRef = useRef(isModified);
  isModifiedRef.current = isModified;

  // Keep the latest callback without re-running effects
  const onModifiedChangeRef = useRef(onModifiedChange);
  onModifiedChangeRef.current = onModifiedChange;

  // Notify the consumer when the saved/modified state flips
  useEffect(() => {
    onModifiedChangeRef.current?.(isModified);
  }, [isModified]);

  // Set up 'are you sure you want to leave page' for Electron
  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.setCanClose(!isModified);
    }
  }, [isModified]);

  // On unmount: nothing left to protect
  useEffect(
    () => () => {
      window.electronAPI?.setCanClose(true);
      onModifiedChangeRef.current?.(false);
    },
    [],
  );

  // Make sure the edit being typed has reached `ingredient` before reading it
  const flushPendingEdits = useCallback(async () => {
    const active = document.activeElement;
    if (active && editorContainerRef.current?.contains(active)) {
      active.blur();
    }
    await new Promise((resolve) =>
      requestAnimationFrame(() => setTimeout(resolve, 0)),
    );
  }, []);

  const save = useCallback(async () => {
    if (savingRef.current) return false;
    savingRef.current = true;
    try {
      await flushPendingEdits();

      const source = loadedSourceRef.current;
      const rows = ingredientRef.current;
      if (!source || !rows) return false;

      const response = await saveTsvIngredient({
        localPath: source.localPath,
        bookCode: source.bookCode,
        ingredient: rows,
        debug: debugRef.current,
      });

      if (response.ok) {
        enqueueSnackbar(
          `${doI18n("pages:core-contenthandler_bcv:saved", i18nRef.current)}`,
          { variant: "success" },
        );
        // Mark as saved only after the server confirmed, and only if the same book is still loaded
        if (loadedSourceRef.current === source) {
          setMd5IngredientRef.current(md5(JSON.stringify(rows)));
        }
        return true;
      }

      enqueueSnackbar(
        `${doI18n("pages:core-contenthandler_bcv:save_error", i18nRef.current)}: ${response.status}`,
        { variant: "error" },
      );
      return false;
    } catch (err) {
      enqueueSnackbar(
        `${doI18n("pages:core-contenthandler_bcv:save_error", i18nRef.current)}: ${err}`,
        { variant: "error" },
      );
      return false;
    } finally {
      savingRef.current = false;
    }
  }, [debugRef, i18nRef, flushPendingEdits]);

  useImperativeHandle(
    ref,
    () => ({
      save,
      getIngredient: () => ingredientRef.current,
      isModified: () => isModifiedRef.current,
    }),
    [save],
  );

  const notesExist = currentChapter
    ? ingredient.filter((l) => l[0].startsWith(`${currentChapter}:`))
    : [];

  return (
    <Box
      ref={editorContainerRef}
      sx={{ display: "flex", flexDirection: "column" }}
    >
      {showNavigation && (
        <Box
          sx={{
            position: "fixed",
            top: "48px",
            left: 0,
            right: 0,
            display: "flex",
            padding: 2,
            flexDirection: "row",
            gap: 1,
          }}
        >
          {showSaveButton && (
            <SaveTsvButton onClick={save} disabled={!isModified} />
          )}
          <Tooltip
            title={doI18n(
              "pages:core-contenthandler_bcv:button_edit_layout",
              i18nRef.current,
              debugRef.current,
            )}
          >
            <IconButton
              disabled={isModified}
              onClick={() =>
                navigate({
                  pathname: "/",
                  search: "return-page=workspace",
                })
              }
            >
              <LayoutIcon />
            </IconButton>
          </Tooltip>
          <BCVNavigation
            navigation={navigation}
            bcvRef={bcvRef}
            i18nRef={i18nRef}
            currentProjectRef={currentProjectRef}
            debugRef={debugRef}
          />
        </Box>
      )}
      {hiddenFields.length > 0 && (
        <Box
          sx={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 1,
            color: "text.secondary",
            paddingLeft: 2,
          }}
        >
          <IconSettingSmall />
          <Typography variant="caption">
            {" "}
            {hiddenFields.length}{" "}
            {doI18n(
              `pages:core-contenthandler_bcv:hidden_fields`,
              i18nRef.current,
            )}
          </Typography>
        </Box>
      )}
      <AccordionTsv
        ingredient={ingredient}
        setIngredient={setIngredient}
        metadata={metadata}
        i18nRef={i18nRef}
        debugRef={debugRef}
        currentReference={currentReference}
        setCurrentReference={setCurrentReference}
        hiddenFields={hiddenFields}
        pendingRef={pendingRef}
        BookCurrent={bcvRef.current.bookCode}
      />
    </Box>
  );
});

export default BcvNotesEditorMuncher;
