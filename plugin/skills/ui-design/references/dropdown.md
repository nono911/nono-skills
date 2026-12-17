# Dropdown optical check

For a dropdown, inspect two gaps on the rendered control: the longest realistic label to the nearest visible chevron stroke, and the outermost painted tip to the trailing border. Ignore transparent space inside the SVG box when judging either gap. Compare the latter with the leading text inset and neighboring controls; keep it optically balanced even for a short label. Text padding alone may not move a native indicator. Prefer the project's select pattern, preserve keyboard and focus behavior, and recheck at the same width after adjusting.
