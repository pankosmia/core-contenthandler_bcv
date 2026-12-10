import { IconButton } from "@mui/material";
import SaveIcon from "@mui/icons-material/Save";

/**
 * Presentational save button.
 * Usable inside the editor or anywhere in a consumer app:
 *   <SaveTsvButton onClick={() => editorRef.current?.save()} disabled={!modified} />
 */
function SaveTsvButton({ onClick, disabled = false, ...props }) {
  return (
    <IconButton
      onClick={() => {
        onClick?.();
      }}
      disabled={disabled}
      sx={{
        "&.Mui-disabled": {
          color: "#bebbbbff",
        },
      }}
      {...props}
    >
      <SaveIcon color={disabled ? "inherit" : "primary"} />
    </IconButton>
  );
}

export default SaveTsvButton;
