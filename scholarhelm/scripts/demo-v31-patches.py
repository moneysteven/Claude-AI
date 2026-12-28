# V31 (owner, 28 December 2026): "Student Unique QR Code & Instant Parent Linking". Run by
# build-polished-demo.py (exec) after the V30 pass. It never edits the owner's original file; it
# rewrites the built copy.
#  1. v31.css is the very last layer of the stylesheet. v31.js is the last R5 part (listed in
#     build-polished-demo.py): the student's My Parent Code (QR, Copy code, linked parents, Request
#     to unlink; no camera), the parent's scanner and "Type code instead" with the date of birth,
#     5 tries then a 15-minute pause, Remove child, the unlink request banner, and the school
#     admin's emergency Unlink guardian. All simulated with invented records.

_v31_css = open(os.path.join(PARTS, "v31.css"), encoding="utf-8").read()
if "</style" in _v31_css.lower():
    fail("[v31 CSS] the part closes its own tag")
rep("v31 CSS", "\n</style>\n\n<header", "\n" + _v31_css + "</style>\n\n<header")
