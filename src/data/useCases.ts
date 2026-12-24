import { lazy, ComponentType } from 'react';
import { ToolComponentProps } from '@tools/defineTool';

export interface UseCaseFaq {
  question: string;
  answer: string;
}

export interface UseCaseTableRow {
  cells: string[];
}

export interface UseCasePage {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  icon: string;
  toolTitle: string;
  toolPath: string;
  intro: string;
  steps: string[];
  tableHeading: string;
  tableHeaders: string[];
  tableRows: UseCaseTableRow[];
  tips: string[];
  faqs: UseCaseFaq[];
  relatedLinks: { label: string; path: string }[];
  component: React.LazyExoticComponent<ComponentType<ToolComponentProps>>;
}

export const USE_CASES: UseCasePage[] = [
  {
    slug: 'compress-image-to-50kb',
    title: 'Compress Image to 50KB Online',
    metaTitle: 'Compress Image to 50KB Online (Free, No Upload) | Toolso.me',
    metaDescription:
      'Reduce JPG, PNG, or WebP photo file sizes down to 50KB or under directly in your browser. Useful for job portals, exam applications, and ID forms.',
    category: 'image-generic',
    icon: 'lucide:minimize-2',
    toolTitle: 'Compress Images',
    toolPath: '/image-generic/compress',
    intro:
      'Many online application portals reject photos larger than 50KB or 100KB. Use the compressor below to lower file size right in your browser without uploading personal photos to a third-party server.',
    steps: [
      'Upload your JPG, PNG, or WebP photo using the file picker or drag-and-drop box.',
      'Open the Settings panel below the preview and start with a quality value between 65 and 80 for photographs.',
      'Check the compressed output preview to make sure facial details and edges remain sharp.',
      'Download the optimized file. If it is still above 50KB, lower quality in small steps (5 to 10 points) or resize dimensions first.'
    ],
    tableHeading: 'Common Upload Size Limits & Starting Quality',
    tableHeaders: [
      'Portal Type',
      'Typical Limit',
      'Best Format',
      'Starting Quality'
    ],
    tableRows: [
      {
        cells: [
          'Signature scans',
          '10KB to 20KB',
          'JPG',
          '60 to 70 (resize first)'
        ]
      },
      { cells: ['Exam / job form photos', '20KB to 50KB', 'JPG', '65 to 75'] },
      {
        cells: [
          'College admission uploads',
          '50KB to 100KB',
          'JPG or WebP',
          '75 to 82'
        ]
      },
      {
        cells: ['Email & resume headshots', '100KB to 250KB', 'JPG', '80 to 85']
      }
    ],
    tips: [
      'Converting a large PNG photo to JPG usually cuts file size dramatically before lowering quality.',
      'Always resize oversized phone photos (such as 4000x3000px) down to 600px or smaller before aiming for 50KB.',
      'Keep a backup of your original uncompressed photo in case you need a print copy later.'
    ],
    faqs: [
      {
        question: 'Does my photo get uploaded to a server when I compress it?',
        answer:
          'No. Compression runs locally in your browser using client-side JavaScript, so your photo stays on your device.'
      },
      {
        question: 'Why does my PNG stay larger than 50KB after compression?',
        answer:
          'PNG uses lossless compression, which preserves exact pixel data and creates larger files for real-world photos. Exporting or converting to JPG produces much smaller files for portraits and snapshots.'
      },
      {
        question: 'Will compressing to 50KB make my photo blurry?',
        answer:
          'At small display dimensions (such as 200x230px or 413x531px), a 50KB JPG stays clear and readable. Blur usually happens when compressing a multi-megapixel image without resizing dimensions first.'
      }
    ],
    relatedLinks: [
      { label: 'Resize Image', path: '/image-generic/resize' },
      { label: 'Crop Image', path: '/image-generic/crop' },
      { label: 'Compress PNG', path: '/png/compress-png' },
      {
        label: 'Passport Photo Guide',
        path: '/use-cases/resize-passport-photo-online'
      }
    ],
    component: lazy(() => import('../pages/tools/image/generic/compress'))
  },
  {
    slug: 'resize-passport-photo-online',
    title: 'Resize Passport & ID Photo Online',
    metaTitle: 'Resize Passport & ID Photo Online (Pixel Guide) | Toolso.me',
    metaDescription:
      'Resize passport, visa, and ID photos to exact pixel dimensions directly in your browser. Includes US, UK, EU, and India reference sizes.',
    category: 'image-generic',
    icon: 'lucide:scaling',
    toolTitle: 'Resize Image',
    toolPath: '/image-generic/resize',
    intro:
      'Different countries and application portals require strict pixel widths and heights for ID photos. Resize one or multiple photos locally in your browser using exact pixel dimensions or percentage scaling.',
    steps: [
      'Select your portrait photo or drag multiple images into the input box.',
      'Choose "Resize by Pixels" in the Settings panel.',
      'Keep "Maintain Aspect Ratio" enabled to avoid stretching faces, or crop your photo to the matching ratio first.',
      'Enter the required width or height from the reference table below and download the resized file.'
    ],
    tableHeading: 'Common Passport & Visa Photo Dimensions (at 300 DPI)',
    tableHeaders: [
      'Document / Region',
      'Physical Size',
      'Pixel Size (300 DPI)',
      'Aspect Ratio'
    ],
    tableRows: [
      {
        cells: [
          'US Passport / Visa',
          '2 x 2 in (51 x 51 mm)',
          '600 x 600 px',
          '1 : 1 (square)'
        ]
      },
      {
        cells: [
          'India Passport / OCI',
          '2 x 2 in (51 x 51 mm)',
          '600 x 600 px',
          '1 : 1 (square)'
        ]
      },
      { cells: ['UK Passport', '35 x 45 mm', '413 x 531 px', '7 : 9'] },
      { cells: ['Schengen / EU Visa', '35 x 45 mm', '413 x 531 px', '7 : 9'] },
      { cells: ['Canada Passport', '50 x 70 mm', '591 x 827 px', '5 : 7'] }
    ],
    tips: [
      'Always check the official instructions on the portal you are submitting to, as some forms require lower pixel sizes (such as 200x230px).',
      'Crop to the right aspect ratio before resizing so your head and shoulders stay centered and unstretched.',
      'If a portal also enforces a KB limit after resizing, open the output in Compress Images to finish optimizing it.'
    ],
    faqs: [
      {
        question:
          'How do I avoid stretching my photo when changing width and height?',
        answer:
          'Leave Maintain Aspect Ratio enabled. If the target form uses a different ratio (for example, turning a rectangular portrait into a square 1:1 photo), crop it first using Crop Image.'
      },
      {
        question: 'Can I resize several ID photos at the same time?',
        answer:
          'Yes. Drop multiple images into the input panel and download them individually or together as a single ZIP archive.'
      },
      {
        question:
          'Are these dimensions guaranteed for every government portal?',
        answer:
          'The table shows standard 300 DPI equivalents for common physical sizes. Official portals occasionally update pixel ranges, lighting rules, or background color rules, so confirm requirements on the submission page.'
      }
    ],
    relatedLinks: [
      { label: 'Crop Image', path: '/image-generic/crop' },
      { label: 'Remove Background', path: '/image-generic/remove-background' },
      {
        label: 'Compress to 50KB Guide',
        path: '/use-cases/compress-image-to-50kb'
      },
      { label: 'Compress Images', path: '/image-generic/compress' }
    ],
    component: lazy(() => import('../pages/tools/image/generic/resize'))
  },
  {
    slug: 'merge-pdf-files-privately',
    title: 'Merge PDF Files Privately in Your Browser',
    metaTitle: 'Merge PDF Files Online Privately (No Upload) | Toolso.me',
    metaDescription:
      'Combine multiple PDF documents into one file directly inside your browser with zero server uploads. Ideal for contracts, receipts, and school submissions.',
    category: 'pdf',
    icon: 'lucide:files',
    toolTitle: 'Merge PDF',
    toolPath: '/pdf/merge-pdf',
    intro:
      'Tax forms, signed agreements, bank statements, and academic records should not have to sit on random upload servers just to be combined. Merge PDFs directly on your own device with zero account sign-up.',
    steps: [
      'Click "Select files" or drop all PDFs you want to combine into the input panel.',
      'Check the file list order and remove any extra file with the clear icon before merging.',
      'Wait for the browser to assemble the combined PDF locally.',
      'Click Download to save the single merged document to your device.'
    ],
    tableHeading: 'When Client-Side PDF Merging Works Best',
    tableHeaders: ['Use Case', 'Why Local Merging Helps', 'Recommended Prep'],
    tableRows: [
      {
        cells: [
          'Resumes & cover letters',
          'Keeps contact details off third-party servers',
          'Export both files as PDF first'
        ]
      },
      {
        cells: [
          'Expense & receipt bundles',
          'Fast for multi-page monthly reports',
          'Name files 01-, 02- before uploading'
        ]
      },
      {
        cells: [
          'ID & visa packet uploads',
          'Sensitive personal records stay on device',
          'Unlock password-protected PDFs first'
        ]
      },
      {
        cells: [
          'Assignment submissions',
          'Combines notes, scans, and cover sheets',
          'Convert images to PDF beforehand'
        ]
      }
    ],
    tips: [
      'Very large scanned PDFs (hundreds of high-DPI pages) use your browser memory, so close unused tabs if merging large packets on a phone.',
      'If one of your PDFs is password-protected, remove its password first before combining it with other documents.',
      'Need only selected pages from a PDF? Use Split PDF first, then merge the extracted pages together.'
    ],
    faqs: [
      {
        question: 'Is there a watermark added to the merged PDF?',
        answer:
          'No. The output file contains only your original PDF pages with no added watermark or branding.'
      },
      {
        question: 'How does merging work without uploading my files?',
        answer:
          'Toolso.me uses pdf-lib inside your browser tab to read each selected PDF from local memory, copy its pages into a new document, and trigger a local download.'
      },
      {
        question: 'Can I merge PDFs on a phone or tablet?',
        answer:
          'Yes. Modern mobile browsers support client-side merging for typical document sizes, though desktop browsers handle very large multi-file scans faster.'
      }
    ],
    relatedLinks: [
      { label: 'Split PDF', path: '/pdf/split-pdf' },
      { label: 'Rotate PDF', path: '/pdf/rotate-pdf' },
      { label: 'Protect PDF', path: '/pdf/protect-pdf' },
      { label: 'PDF to PNG', path: '/pdf/pdf-to-png' }
    ],
    component: lazy(() => import('../pages/tools/pdf/merge-pdf'))
  },
  {
    slug: 'extract-text-from-screenshot',
    title: 'Extract Text from Screenshot Online (OCR)',
    metaTitle: 'Extract Text from Screenshot Online (Free OCR) | Toolso.me',
    metaDescription:
      'Copy text out of screenshots, scanned notes, and photos using browser-based OCR. Runs locally with Tesseract.js and no account required.',
    category: 'image-generic',
    icon: 'lucide:scan-text',
    toolTitle: 'Image to Text (OCR)',
    toolPath: '/image-generic/image-to-text',
    intro:
      'When you need text trapped inside a screenshot, slide deck image, receipt, or scanned handout, browser-based OCR converts the pixels into editable, copyable text directly on your machine.',
    steps: [
      'Upload or paste (Ctrl+V) your screenshot or scanned image directly into the input box.',
      'Choose the text language in Settings if your image is not in English.',
      'Wait briefly while the OCR engine loads and reads the image locally.',
      'Review the extracted text for any minor punctuation fixes, then copy or download it.'
    ],
    tableHeading: 'How to Get Higher OCR Accuracy',
    tableHeaders: ['Image Type', 'Expected Accuracy', 'Quick Improvement Tip'],
    tableRows: [
      {
        cells: [
          'Clean digital screenshots',
          'Very high',
          'Keep 100% zoom or retina resolution'
        ]
      },
      {
        cells: [
          'Printed documents & receipts',
          'High',
          'Crop out busy backgrounds and shadows'
        ]
      },
      {
        cells: [
          'Presentation slides',
          'High',
          'Ensure text has strong contrast against background'
        ]
      },
      {
        cells: [
          'Handwritten notes',
          'Variable',
          'Use clear block lettering in even lighting'
        ]
      }
    ],
    tips: [
      'Cropping tightly around the paragraph you need removes logos and icons that can introduce random characters.',
      'Press Ctrl+V on desktop to paste a screenshot straight from your clipboard without saving it first.',
      'Always double-check numbers, URLs, email addresses, and code snippets extracted by OCR before reusing them.'
    ],
    faqs: [
      {
        question: 'Can I paste a screenshot straight from my clipboard?',
        answer:
          'Yes. After taking a screenshot, press Ctrl+V (or Cmd+V on Mac) while on the page to load the image into the OCR tool.'
      },
      {
        question: 'Why does the first OCR run take a few extra seconds?',
        answer:
          'The OCR language model downloads into your browser the first time you run it so text recognition can execute locally without uploading your images.'
      },
      {
        question: 'Does OCR preserve exact tables and multi-column layouts?',
        answer:
          'Simple single-column text extracts cleanly. Complex multi-column layouts or dense tables may need manual line-break cleanup after copying.'
      }
    ],
    relatedLinks: [
      { label: 'Crop Image', path: '/image-generic/crop' },
      { label: 'Rotate Image', path: '/image-generic/rotate' },
      { label: 'PDF to PNG', path: '/pdf/pdf-to-png' },
      { label: 'Split Text', path: '/string/split' }
    ],
    component: lazy(() => import('../pages/tools/image/generic/image-to-text'))
  },
  {
    slug: 'format-and-validate-json',
    title: 'Format, Prettify & Validate JSON Online',
    metaTitle: 'Format & Validate JSON Online (API Debugger) | Toolso.me',
    metaDescription:
      'Beautify minified API responses, switch between 2 spaces, 4 spaces, or tabs, and catch syntax issues locally in your browser.',
    category: 'json',
    icon: 'lucide:braces',
    toolTitle: 'Prettify JSON',
    toolPath: '/json/prettify',
    intro:
      'Debugging compact, single-line API payloads or config files is frustrating. Paste your raw JSON below to format it into readable, indented lines right in your browser without sending private tokens or payloads to a remote service.',
    steps: [
      'Paste raw or minified JSON into the Input JSON editor (or load a local .json file).',
      'Adjust indentation in the Settings panel below: choose spaces (2 or 4) or tabs.',
      'Inspect the formatted output on the right with syntax highlighting and collapsible sections.',
      'Click Copy to clipboard or Download to save the cleaned .json file.'
    ],
    tableHeading: 'Most Common JSON Syntax Errors & Fixes',
    tableHeaders: ['Error Symptom', 'Invalid Example', 'Valid JSON Fix'],
    tableRows: [
      { cells: ['Trailing comma', '{ "a": 1, }', '{ "a": 1 }'] },
      { cells: ['Single quotes', "{ 'key': 'value' }", '{ "key": "value" }'] },
      { cells: ['Unquoted keys', '{ name: "Sam" }', '{ "name": "Sam" }'] },
      {
        cells: [
          'Comments inside JSON',
          '{ // note\n "a": 1 }',
          '{ "a": 1 } (remove comments)'
        ]
      }
    ],
    tips: [
      'Remove any API keys, session tokens, or customer emails before sharing formatted JSON publicly.',
      'Use Validate JSON when you want explicit syntax error reporting on complex nested payloads.',
      'Switch to Minify JSON before embedding static JSON payloads into scripts or configs to save bytes.'
    ],
    faqs: [
      {
        question: 'Is it safe to paste production API responses here?',
        answer:
          'Formatting runs locally inside your browser tab with no backend upload, so your JSON stays in local memory.'
      },
      {
        question: 'Should I use 2 spaces, 4 spaces, or tabs?',
        answer:
          'Most JavaScript, TypeScript, and REST API conventions use 2 spaces. Python and some configuration repositories prefer 4 spaces. Use whichever matches your project formatter.'
      },
      {
        question: 'Why does JSON reject comments and trailing commas?',
        answer:
          'The standard JSON specification (RFC 8259) strictly forbids comments, single-quoted strings, unquoted keys, and trailing commas so every parser behaves identically.'
      }
    ],
    relatedLinks: [
      { label: 'Validate JSON', path: '/json/validateJson' },
      { label: 'Minify JSON', path: '/json/minify' },
      { label: 'JSON to CSV', path: '/json/json-to-csv' },
      { label: 'JSON to XML', path: '/json/json-to-xml' }
    ],
    component: lazy(() => import('../pages/tools/json/prettify'))
  },
  {
    slug: 'remove-image-background-for-profile',
    title: 'Remove Image Background for Profile Photos',
    metaTitle: 'Remove Image Background Online (Free PNG Cutout) | Toolso.me',
    metaDescription:
      'Remove backgrounds from portraits, headshots, and product photos right in your browser to download a clean transparent PNG with no server upload.',
    category: 'image-generic',
    icon: 'lucide:eraser',
    toolTitle: 'Remove Background from Image',
    toolPath: '/image-generic/remove-background',
    intro:
      'Create a clean transparent PNG cutout for LinkedIn avatars, resume photos, store thumbnails, or slide decks without sending personal photos to a cloud editor.',
    steps: [
      'Upload or paste (Ctrl+V) a clear portrait, object, or product photo.',
      'Wait briefly while the browser downloads and runs the local background-removal model.',
      'Review edges around hair, glasses, or shoulders on the transparent PNG preview.',
      'Click Download to save your cutout with transparency preserved.'
    ],
    tableHeading: 'Photo Types & Expected Cutout Quality',
    tableHeaders: ['Photo Type', 'Edge Quality', 'Best Shooting Tip'],
    tableRows: [
      {
        cells: [
          'Headshots on plain wall',
          'Very clean',
          'Stand 1 to 2 feet away from the wall'
        ]
      },
      {
        cells: [
          'Product photos on table',
          'High',
          'Use even soft light to avoid harsh shadows'
        ]
      },
      {
        cells: [
          'Logos & flat graphics',
          'Good',
          'Try Create Transparent PNG for solid backgrounds'
        ]
      },
      {
        cells: [
          'Busy crowd backgrounds',
          'Moderate',
          'Crop tightly around the main subject first'
        ]
      }
    ],
    tips: [
      'First run loads the ONNX segmentation model into browser cache so later cutouts run faster.',
      'Use Crop Image beforehand if the subject only fills a small portion of a high-resolution photo.',
      'For solid white or single-color backgrounds, Create Transparent PNG is often faster and sharper.'
    ],
    faqs: [
      {
        question:
          'Does the background removal keep transparency in the downloaded file?',
        answer:
          'Yes. The output downloads as a PNG with a transparent alpha channel so you can layer it over any background color or template.'
      },
      {
        question: 'Why does the first image take longer than the second one?',
        answer:
          'The segmentation model downloads once into your browser cache so all processing stays local instead of uploading photos to an external API.'
      },
      {
        question: 'Are HEIC photos from iPhone supported?',
        answer:
          'Yes. HEIC files are converted to PNG locally in your browser before the background is removed.'
      }
    ],
    relatedLinks: [
      {
        label: 'Create Transparent PNG',
        path: '/image-generic/create-transparent'
      },
      { label: 'Crop Image', path: '/image-generic/crop' },
      {
        label: 'Passport Photo Guide',
        path: '/use-cases/resize-passport-photo-online'
      },
      { label: 'Compress PNG', path: '/png/compress-png' }
    ],
    component: lazy(
      () => import('../pages/tools/image/generic/remove-background')
    )
  },
  {
    slug: 'convert-jpg-to-png-transparent',
    title: 'Convert JPG to PNG Online',
    metaTitle: 'Convert JPG to PNG Online (Lossless, No Upload) | Toolso.me',
    metaDescription:
      'Convert JPEG images to lossless PNG format directly in your browser. Ideal for graphics, editing workflows, and preparing images for transparency.',
    category: 'png',
    icon: 'lucide:file-image',
    toolTitle: 'Convert JPG to PNG',
    toolPath: '/png/convert-jgp-to-png',
    intro:
      'Switch from lossy JPG to lossless PNG when you need crisp edits without adding more JPEG compression artifacts, or before removing a background for transparency.',
    steps: [
      'Drop your JPG or JPEG file into the image input panel.',
      'Preview the converted PNG output generated inside your browser.',
      'Optionally pair it with Create Transparent PNG or Remove Background if you need alpha transparency.',
      'Download the finished PNG file to your device.'
    ],
    tableHeading: 'When to Use JPG vs PNG',
    tableHeaders: ['Use Case', 'Recommended Format', 'Reason'],
    tableRows: [
      {
        cells: [
          'Transparent logos & overlays',
          'PNG',
          'Supports alpha transparency channel'
        ]
      },
      {
        cells: [
          'Screenshots with sharp text',
          'PNG',
          'No blurry JPEG compression halos around text'
        ]
      },
      {
        cells: [
          'Portraits & travel photos',
          'JPG',
          'Much smaller file size for continuous tones'
        ]
      },
      {
        cells: [
          'Repeatedly edited graphics',
          'PNG',
          'Prevents generation loss across saves'
        ]
      }
    ],
    tips: [
      'Converting a JPG to PNG does not magically add transparency by itself; run Remove Background or Create Transparent PNG afterward.',
      'Expect PNG file sizes to be larger than the source JPG because PNG stores lossless pixel data.',
      'If a portal rejects large PNG uploads, optimize the result with Compress PNG or switch back to JPG.'
    ],
    faqs: [
      {
        question:
          'Does converting JPG to PNG improve original photo sharpness?',
        answer:
          'No. It prevents further quality loss on future edits, but it cannot restore detail that was already discarded when the JPG was saved.'
      },
      {
        question: 'Why is the converted PNG file larger than the JPG?',
        answer:
          'JPG discards subtle visual details to shrink photographic files, while PNG preserves every pixel losslessly.'
      },
      {
        question: 'Can I make the background transparent after converting?',
        answer:
          'Yes. Open the downloaded PNG in Create Transparent PNG (for solid colors) or Remove Background from Image (for photos).'
      }
    ],
    relatedLinks: [
      { label: 'Compress PNG', path: '/png/compress-png' },
      {
        label: 'Create Transparent PNG',
        path: '/image-generic/create-transparent'
      },
      { label: 'Remove Background', path: '/image-generic/remove-background' },
      {
        label: 'Compress to 50KB Guide',
        path: '/use-cases/compress-image-to-50kb'
      }
    ],
    component: lazy(() => import('../pages/tools/image/png/convert-jgp-to-png'))
  },
  {
    slug: 'compress-png-without-losing-quality',
    title: 'Compress PNG Without Losing Quality',
    metaTitle: 'Compress PNG Online (Keep Sharp Text & Alpha) | Toolso.me',
    metaDescription:
      'Reduce PNG screenshot, UI graphic, and icon file sizes locally in your browser while preserving transparency and crisp text edges.',
    category: 'png',
    icon: 'lucide:shrink',
    toolTitle: 'Compress PNG',
    toolPath: '/png/compress-png',
    intro:
      'PNG screenshots, UI assets, and transparent icons often weigh more than needed. Trim extra bytes locally while keeping sharp edges and alpha transparency intact.',
    steps: [
      'Upload the PNG screenshot, graphic, or icon you want to shrink.',
      'Adjust the quality setting in the Settings panel below the preview.',
      'Compare fine text and transparent borders in the compressed output preview.',
      'Download the smaller PNG file for your website, slide deck, or docs.'
    ],
    tableHeading: 'PNG Optimization Guide by Asset Type',
    tableHeaders: ['Asset Type', 'Suggested Quality', 'What to Watch'],
    tableRows: [
      {
        cells: [
          'UI screenshots & charts',
          '75 to 90',
          'Keep text crisp without banding'
        ]
      },
      {
        cells: [
          'Icons & brand badges',
          '80 to 95',
          'Verify smooth transparent edges'
        ]
      },
      {
        cells: [
          'Blog hero illustrations',
          '65 to 80',
          'Check gradients for color steps'
        ]
      },
      {
        cells: [
          'Camera photos saved as PNG',
          'Switch to JPG',
          'JPG cuts photo size by 60 to 85%'
        ]
      }
    ],
    tips: [
      'Lowering quality reduces the PNG color palette slightly, which shrinks flat UI graphics dramatically.',
      'Resizing oversized retina screenshots to exact display dimensions saves more bytes than compression alone.',
      'Test transparent PNG assets on both light and dark backgrounds after compressing.'
    ],
    faqs: [
      {
        question: 'Does PNG compression keep transparent backgrounds?',
        answer:
          'Yes. Alpha transparency is preserved when optimizing PNG files in this tool.'
      },
      {
        question: 'Why does my PNG barely shrink at quality 95?',
        answer:
          'Images with millions of photographic colors leave little room for lossless reduction. Lowering quality slightly or exporting photos as JPG yields bigger savings.'
      },
      {
        question: 'Is there any daily limit on how many PNGs I can compress?',
        answer:
          'No. Because compression runs directly inside your browser, there are no server queues or daily upload caps.'
      }
    ],
    relatedLinks: [
      { label: 'Compress Images', path: '/image-generic/compress' },
      { label: 'Convert JPG to PNG', path: '/png/convert-jgp-to-png' },
      { label: 'Resize Image', path: '/image-generic/resize' },
      {
        label: 'Compress to 50KB Guide',
        path: '/use-cases/compress-image-to-50kb'
      }
    ],
    component: lazy(() => import('../pages/tools/image/png/compress-png'))
  },
  {
    slug: 'add-watermark-to-photos',
    title: 'Add Watermark to Photos Online',
    metaTitle: 'Add Text Watermark to Photos Online (Free) | Toolso.me',
    metaDescription:
      'Stamp copyright text, brand names, or draft labels onto photos locally in your browser with customizable opacity, size, and placement.',
    category: 'image-generic',
    icon: 'lucide:stamp',
    toolTitle: 'Watermark Images',
    toolPath: '/image-generic/watermark',
    intro:
      'Protect client proofs, portfolio shots, or document scans by adding a subtle text watermark directly inside your browser before sharing them online.',
    steps: [
      'Upload the photo or document image you want to label.',
      'Enter your watermark text (such as your name, website, or "DRAFT") in Settings.',
      'Tune font size, opacity, color, and position until the mark is visible without ruining the image.',
      'Download the watermarked file directly to your device.'
    ],
    tableHeading: 'Watermark Placement Recommendations',
    tableHeaders: ['Purpose', 'Recommended Style', 'Suggested Opacity'],
    tableRows: [
      {
        cells: [
          'Photography client proofs',
          'Centered or tiled light text',
          '25% to 40%'
        ]
      },
      {
        cells: [
          'Portfolio & blog images',
          'Bottom-right small corner credit',
          '60% to 75%'
        ]
      },
      {
        cells: [
          'ID / document safety copy',
          'Diagonal note (e.g. "For XYZ only")',
          '45% to 65%'
        ]
      },
      {
        cells: [
          'Internal review drafts',
          'Large top-center "DRAFT" stamp',
          '40% to 55%'
        ]
      }
    ],
    tips: [
      'Use light text with subtle transparency over dark photos, or dark text over bright backgrounds.',
      'Keep your unwatermarked master file saved separately in case you need a clean export later.',
      'When sharing ID card scans for verification, include the recipient name and date in the watermark text.'
    ],
    faqs: [
      {
        question:
          'Can a watermark be placed in any corner or across the center?',
        answer:
          'Yes. Adjust the position and styling options inside the Settings panel to match your image composition.'
      },
      {
        question: 'Is my original image overwritten?',
        answer:
          'No. The tool produces a new downloadable image file so your original stays untouched on your device.'
      },
      {
        question:
          'What opacity looks professional without distracting viewers?',
        answer:
          'For subtle corner branding, 50% to 70% works well. For full-frame proof protection, 25% to 40% keeps the photo readable.'
      }
    ],
    relatedLinks: [
      { label: 'Image Editor', path: '/image-generic/editor' },
      { label: 'Change Image Opacity', path: '/image-generic/change-opacity' },
      { label: 'Resize Image', path: '/image-generic/resize' },
      { label: 'Compress Images', path: '/image-generic/compress' }
    ],
    component: lazy(() => import('../pages/tools/image/generic/watermark'))
  },
  {
    slug: 'create-qr-code-for-wifi-or-url',
    title: 'Create QR Code for Wi-Fi, URL, or Text',
    metaTitle: 'Free QR Code Generator (Wi-Fi, URL, Email, Text) | Toolso.me',
    metaDescription:
      'Generate crisp, static QR codes for websites, guest Wi-Fi networks, emails, or plain text directly in your browser. No tracking redirects or expiration.',
    category: 'image-generic',
    icon: 'lucide:qr-code',
    toolTitle: 'QR Code Generator',
    toolPath: '/image-generic/qr-code',
    intro:
      'Generate clean, permanent static QR codes that point straight to your website, guest Wi-Fi, or contact details with zero tracking links or paid expiration traps.',
    steps: [
      'Choose the QR code type (URL, Wi-Fi, email, phone, or plain text) in the tool.',
      'Fill in the target details carefully, including https:// for web links.',
      'Customize colors and size while keeping strong dark-on-light contrast for reliable scanning.',
      'Download the QR image and test it with a phone camera before printing.'
    ],
    tableHeading: 'Static QR Code Print Sizing Guide',
    tableHeaders: ['Placement', 'Scan Distance', 'Minimum Print Size'],
    tableRows: [
      { cells: ['Business cards & badges', '15 to 25 cm', '2.0 x 2.0 cm'] },
      { cells: ['Table menus & flyers', '30 to 60 cm', '3.5 x 3.5 cm'] },
      { cells: ['Wall posters & storefronts', '1 to 2 m', '10 x 10 cm'] },
      { cells: ['Presentation slides', '2 to 4 m', '25 x 25 cm'] }
    ],
    tips: [
      'Always keep a clean white margin (quiet zone) around the QR code so phone cameras lock on quickly.',
      'Test every printed QR code on both iOS and Android cameras under normal indoor lighting.',
      'Static QR codes never expire, so double-check spelling before printing large batches.'
    ],
    faqs: [
      {
        question: 'Do these QR codes expire or show ads when scanned?',
        answer:
          'No. They are static QR codes generated directly in your browser containing your raw URL or data, so they never expire or route through a third-party redirect.'
      },
      {
        question: 'Why will my colored QR code not scan on some phones?',
        answer:
          'Most camera scanners expect dark foreground squares on a light background. Avoid inverted light-on-dark palettes or low-contrast pastel colors.'
      },
      {
        question: 'Can guests join Wi-Fi without typing the password?',
        answer:
          'Yes. Select the Wi-Fi option, enter the exact network name (SSID), password, and security type (WPA/WPA2), and scanning the code prompts phones to join.'
      }
    ],
    relatedLinks: [
      { label: 'Image Editor', path: '/image-generic/editor' },
      { label: 'Resize Image', path: '/image-generic/resize' },
      { label: 'URL Encoder', path: '/string/url-encode-string' },
      { label: 'Compress PNG', path: '/png/compress-png' }
    ],
    component: lazy(() => import('../pages/tools/image/generic/qr-code'))
  },
  {
    slug: 'split-pdf-extract-pages',
    title: 'Split PDF & Extract Specific Pages',
    metaTitle: 'Split PDF & Extract Pages Online (No Upload) | Toolso.me',
    metaDescription:
      'Extract individual pages or custom page ranges (such as 1, 3-5, 8) from a PDF locally in your browser without uploading sensitive files.',
    category: 'pdf',
    icon: 'lucide:scissors',
    toolTitle: 'Split PDF',
    toolPath: '/pdf/split-pdf',
    intro:
      'Pull out only the signature page, receipt, or chapter you actually need from a long PDF document. All page extraction happens inside your browser tab.',
    steps: [
      'Upload the PDF document you want to split or trim.',
      'Enter page numbers or ranges (for example, 1, 3-5) in the Settings panel.',
      'Verify the extracted pages in the output preview box.',
      'Download the new PDF containing only the selected pages.'
    ],
    tableHeading: 'Example Page Range Syntax',
    tableHeaders: ['Input Range', 'Pages Extracted', 'Best For'],
    tableRows: [
      { cells: ['1', 'Page 1 only', 'Cover letters & single invoices'] },
      {
        cells: ['1-3', 'Pages 1, 2, and 3', 'Executive summaries or chapters']
      },
      { cells: ['1, 4, 7', 'Pages 1, 4, and 7', 'Picked receipts or forms'] },
      { cells: ['2, 5-8', 'Pages 2, 5, 6, 7, and 8', 'Custom handout packets'] }
    ],
    tips: [
      'Count actual PDF page numbers (starting from 1), not printed roman numerals or textbook footer numbers.',
      'Combine Split PDF with Merge PDF when you want to reorder chapters or swap out a signed page.',
      'Use Rotate PDF afterward if a scanned page ended up sideways.'
    ],
    faqs: [
      {
        question:
          'Does splitting a PDF reduce text sharpness or vector quality?',
        answer:
          'No. Pages are copied structurally with pdf-lib inside your browser, keeping fonts, links, and vector graphics intact.'
      },
      {
        question: 'Can I extract non-consecutive pages into one file?',
        answer:
          'Yes. Separate single pages and ranges with commas, such as 1, 4-6, 10.'
      },
      {
        question: 'Why does a password-protected PDF fail to split?',
        answer:
          'Encrypted PDFs cannot be parsed without removing the password lock first in your PDF viewer or printing to an unlocked copy.'
      }
    ],
    relatedLinks: [
      { label: 'Merge PDF', path: '/pdf/merge-pdf' },
      { label: 'Rotate PDF', path: '/pdf/rotate-pdf' },
      { label: 'PDF to PNG', path: '/pdf/pdf-to-png' },
      { label: 'Merge PDF Guide', path: '/use-cases/merge-pdf-files-privately' }
    ],
    component: lazy(() => import('../pages/tools/pdf/split-pdf'))
  },
  {
    slug: 'convert-pdf-to-png-images',
    title: 'Convert PDF Pages to PNG Images',
    metaTitle: 'Convert PDF to PNG Online (Free, No Upload) | Toolso.me',
    metaDescription:
      'Turn PDF document pages into crisp PNG images directly inside your browser. Download individual pages or all slides as images.',
    category: 'pdf',
    icon: 'lucide:images',
    toolTitle: 'PDF to PNG',
    toolPath: '/pdf/pdf-to-png',
    intro:
      'Need to paste a PDF slide into a presentation, share a single flyer on social media, or run OCR on a document page? Convert PDF pages to crisp PNG images locally.',
    steps: [
      'Drop your PDF file into the input panel.',
      'Adjust page selection or rendering options in Settings if needed.',
      'Wait while each PDF page renders cleanly in your browser via pdf.js.',
      'Download individual PNG images or save the full set together.'
    ],
    tableHeading: 'Common Reasons to Export PDF as PNG',
    tableHeaders: ['Workflow', 'Why PNG Works Well', 'Follow-Up Tool'],
    tableRows: [
      {
        cells: [
          'Social media carousels',
          'Instant image upload with sharp text',
          'Resize Image'
        ]
      },
      {
        cells: [
          'PowerPoint / Keynote slides',
          'Exact visual layout with zero font shift',
          'Crop Image'
        ]
      },
      {
        cells: [
          'Website previews & thumbnails',
          'Consistent look across all browsers',
          'Compress PNG'
        ]
      },
      {
        cells: [
          'Scanned PDF text extraction',
          'Prepares pages cleanly for OCR',
          'Image to Text (OCR)'
        ]
      }
    ],
    tips: [
      'PNG is best for text-heavy pages, diagrams, and slides because it prevents blurry JPEG artifacts.',
      'If a PNG export is too large for email or a web page, run it through Compress PNG afterward.',
      'For large multi-page PDFs, split out only the pages you need first to save browser memory.'
    ],
    faqs: [
      {
        question: 'Are PDF pages rendered securely on my own device?',
        answer:
          'Yes. Rendering happens locally inside your browser using PDF.js with zero file uploads to external servers.'
      },
      {
        question: 'Will links inside the PDF stay clickable in the PNG?',
        answer:
          'No. PNG is a flat image format, so interactive elements like hyperlinks and selectable text are flattened into pixels.'
      },
      {
        question: 'Can I convert a single page instead of the entire PDF?',
        answer:
          'Yes. Extract the page with Split PDF first or pick the page range in Settings if you only need one slide.'
      }
    ],
    relatedLinks: [
      { label: 'Split PDF', path: '/pdf/split-pdf' },
      { label: 'Compress PNG', path: '/png/compress-png' },
      {
        label: 'Extract Images from PDF',
        path: '/pdf/extract-image-from-pdf'
      },
      { label: 'Image to Text (OCR)', path: '/image-generic/image-to-text' }
    ],
    component: lazy(() => import('../pages/tools/pdf/pdf-to-png'))
  },
  {
    slug: 'password-protect-pdf-online',
    title: 'Password Protect a PDF Online',
    metaTitle: 'Password Protect PDF Online (Lock Locally) | Toolso.me',
    metaDescription:
      'Add password protection to PDF contracts, statements, and personal documents directly inside your browser without uploading sensitive files.',
    category: 'pdf',
    icon: 'lucide:lock',
    toolTitle: 'Protect PDF',
    toolPath: '/pdf/protect-pdf',
    intro:
      'Lock private PDFs before emailing them or backing them up to shared cloud folders. Encryption runs right inside your browser so neither the file nor your password leaves your device.',
    steps: [
      'Upload the unlocked PDF file you want to protect.',
      'Enter a strong password in the Settings panel.',
      'Wait briefly while the browser writes the protected PDF locally.',
      'Download the locked file and verify it prompts for your password when reopened.'
    ],
    tableHeading: 'Simple Password Strength Guidelines',
    tableHeaders: ['Document Sensitivity', 'Recommended Length', 'Good Habit'],
    tableRows: [
      {
        cells: [
          'Casual sharing / drafts',
          '10 to 12 characters',
          'Avoid obvious names or birth years'
        ]
      },
      {
        cells: [
          'Invoices & contracts',
          '12 to 16 characters',
          'Share the password in a separate message'
        ]
      },
      {
        cells: [
          'Tax & financial records',
          '16+ characters (passphrase)',
          'Store inside a password manager'
        ]
      }
    ],
    tips: [
      'Always send the password over a different channel than the email carrying the PDF attachment.',
      'Keep an unencrypted master or store the password safely, because lost passwords cannot be recovered.',
      'Test opening the downloaded file once in your browser or PDF reader before sending it to someone else.'
    ],
    faqs: [
      {
        question: 'Does Toolso.me see or store the password I enter?',
        answer:
          'No. Password encryption runs locally inside your browser tab with no backend server receiving your document or password.'
      },
      {
        question: 'Can you recover my PDF if I forget the password?',
        answer:
          'No. Store your password in a safe place because there is no server copy or reset option.'
      },
      {
        question:
          'Will recipients need special software to open the locked PDF?',
        answer:
          'No. Any standard PDF viewer (Chrome, Edge, Safari, Preview, or Adobe Acrobat) will simply ask for the password before displaying pages.'
      }
    ],
    relatedLinks: [
      { label: 'Merge PDF', path: '/pdf/merge-pdf' },
      { label: 'Split PDF', path: '/pdf/split-pdf' },
      { label: 'Password Generator', path: '/string/password-generator' },
      { label: 'Merge PDF Guide', path: '/use-cases/merge-pdf-files-privately' }
    ],
    component: lazy(() => import('../pages/tools/pdf/protect-pdf'))
  },
  {
    slug: 'trim-video-without-watermark',
    title: 'Trim Video Online Without Watermark',
    metaTitle: 'Trim Video Online Free (No Watermark, Local) | Toolso.me',
    metaDescription:
      'Cut start and end timestamps from MP4, MOV, or WebM clips right in your browser with FFmpeg WASM. No watermarks and no server uploads.',
    category: 'video',
    icon: 'lucide:clapperboard',
    toolTitle: 'Trim Video',
    toolPath: '/video/trim',
    intro:
      'Snip dead air from the start or end of a screen recording, reel, or lecture clip without installing heavy video editors or uploading large files to slow cloud sites.',
    steps: [
      'Select or drop your MP4, MOV, or WebM video file.',
      'Set the exact start and end timestamps in the Settings panel.',
      'Preview and run the local trim powered by WebAssembly FFmpeg.',
      'Download the clean trimmed video with no watermark added.'
    ],
    tableHeading: 'Quick Clip Length Targets by Platform',
    tableHeaders: ['Destination', 'Common Sweet Spot', 'Tip'],
    tableRows: [
      {
        cells: [
          'Bug report screen capture',
          '10 to 30 seconds',
          'Trim out idle loading time'
        ]
      },
      {
        cells: [
          'Instagram Reels / Shorts',
          '15 to 60 seconds',
          'Cut pauses before your first line'
        ]
      },
      {
        cells: [
          'WhatsApp / chat shares',
          'Under 16MB',
          'Pair with Compress Video if needed'
        ]
      },
      {
        cells: [
          'Demo clips in docs',
          '20 to 45 seconds',
          'Or convert short loops to GIF'
        ]
      }
    ],
    tips: [
      'Processing runs inside browser memory, so short clips (under ~200MB) run fastest and most reliably.',
      'Keep desktop tabs light while exporting longer clips so the browser has plenty of free RAM.',
      'Use Extract Audio if you only need the spoken track from a meeting or lecture recording.'
    ],
    faqs: [
      {
        question: 'Does trimming add any watermark or intro card?',
        answer:
          'No. The output video contains only your trimmed clip with no added branding.'
      },
      {
        question: 'Why does the first video run take a few seconds to start?',
        answer:
          'The WebAssembly FFmpeg engine loads into your browser the first time you process a video so cuts execute locally without uploading.'
      },
      {
        question: 'Can I trim very long 4K movies in a mobile browser?',
        answer:
          'Large multi-gigabyte files can hit mobile browser memory limits. For feature-length or 4K projects, a desktop editor is a better fit.'
      }
    ],
    relatedLinks: [
      { label: 'Compress Video', path: '/video/compress' },
      { label: 'Video to GIF', path: '/converters/video-to-gif' },
      { label: 'Extract Audio', path: '/audio/extract-audio' },
      { label: 'Change Video Speed', path: '/video/change-speed' }
    ],
    component: lazy(() => import('../pages/tools/video/trim'))
  },
  {
    slug: 'extract-mp3-audio-from-video',
    title: 'Extract MP3 Audio from Video Online',
    metaTitle: 'Extract MP3 Audio from Video (No Upload) | Toolso.me',
    metaDescription:
      'Pull the audio track from MP4, MOV, or WebM videos as MP3, AAC, or WAV directly inside your browser with no account or server uploads.',
    category: 'audio',
    icon: 'lucide:music',
    toolTitle: 'Extract Audio',
    toolPath: '/audio/extract-audio',
    intro:
      'Turn a recorded lecture, webinar, interview, or phone clip into a standalone MP3, AAC, or WAV audio file right in your browser without waiting on cloud converters.',
    steps: [
      'Upload your MP4, MOV, MKV, or WebM video file.',
      'Pick your preferred output audio format (MP3, AAC, or WAV) in Settings.',
      'Wait while WebAssembly FFmpeg extracts the audio track locally.',
      'Play back the preview and download the audio file.'
    ],
    tableHeading: 'Choosing the Right Output Audio Format',
    tableHeaders: ['Format', 'File Size', 'Best Use Case'],
    tableRows: [
      { cells: ['MP3', 'Small', 'Podcasts, lectures, universal playback'] },
      {
        cells: [
          'AAC',
          'Very small',
          'Mobile devices, Apple apps, clean voice quality'
        ]
      },
      {
        cells: [
          'WAV',
          'Large (uncompressed)',
          'Further editing inside audio software'
        ]
      }
    ],
    tips: [
      'Use MP3 for sharing and everyday listening because it plays smoothly on nearly every phone, car, and media player.',
      'Trim long recordings first using Trim Video if you only want audio from a specific segment.',
      'Use Change Audio Speed afterward if you want faster lecture review playback.'
    ],
    faqs: [
      {
        question: 'Does extracting audio modify or delete my original video?',
        answer:
          'No. The tool reads your video locally and creates a separate audio file to download.'
      },
      {
        question: 'Which format gives the smallest file for voice recordings?',
        answer:
          'AAC and MP3 both compress voice recordings efficiently into small files that are easy to email or share in chats.'
      },
      {
        question:
          'Can I extract audio without uploading private meeting recordings?',
        answer:
          'Yes. Extraction runs locally inside your browser using FFmpeg WebAssembly.'
      }
    ],
    relatedLinks: [
      { label: 'Trim Audio', path: '/audio/trim' },
      { label: 'Change Audio Speed', path: '/audio/change-speed' },
      { label: 'Merge Audio', path: '/audio/merge-audio' },
      {
        label: 'Trim Video Guide',
        path: '/use-cases/trim-video-without-watermark'
      }
    ],
    component: lazy(() => import('../pages/tools/audio/extract-audio'))
  },
  {
    slug: 'convert-json-to-csv-for-excel',
    title: 'Convert JSON to CSV for Excel & Sheets',
    metaTitle: 'Convert JSON to CSV Online (Excel & Sheets Ready) | Toolso.me',
    metaDescription:
      'Turn JSON arrays and API responses into clean CSV spreadsheets directly in your browser. Ready to open in Excel or Google Sheets with no uploads.',
    category: 'json',
    icon: 'lucide:table',
    toolTitle: 'JSON to CSV',
    toolPath: '/json/json-to-csv',
    intro:
      'Exported an API response or database dump in JSON and need to inspect it in Excel or Google Sheets? Convert nested objects and arrays into clean CSV rows locally.',
    steps: [
      'Paste your JSON array or load a local .json file into the left editor.',
      'Review delimiter or formatting options in the Settings panel.',
      'Check the generated CSV header columns and rows on the right.',
      'Download the .csv file and open it directly in Excel, Numbers, or Google Sheets.'
    ],
    tableHeading: 'JSON Shape Tips Before Converting to CSV',
    tableHeaders: ['JSON Structure', 'CSV Result', 'Best Practice'],
    tableRows: [
      {
        cells: [
          'Array of flat objects',
          'Clean rows & columns',
          'Ideal format for instant conversion'
        ]
      },
      {
        cells: [
          'Nested child objects',
          'Flattened or serialized columns',
          'Check column headers after export'
        ]
      },
      {
        cells: [
          'Single JSON object',
          '1 row output',
          'Wrap in [ ... ] if expecting a list'
        ]
      },
      {
        cells: [
          'Invalid / broken JSON',
          'Conversion error',
          'Run Validate JSON first'
        ]
      }
    ],
    tips: [
      'Remove API keys or private credentials before sharing exported spreadsheets externally.',
      'If commas appear inside text values, keep standard double-quote escaping so Excel splits columns correctly.',
      'Use Prettify JSON first when debugging deeply nested payloads.'
    ],
    faqs: [
      {
        question:
          'Will the downloaded CSV open properly in Excel and Google Sheets?',
        answer:
          'Yes. Standard comma-separated CSV files import cleanly into Excel, Google Sheets, Apple Numbers, and BI tools.'
      },
      {
        question: 'Is my JSON data sent to any backend server?',
        answer:
          'No. Conversion runs entirely inside your browser tab so sensitive database exports stay private.'
      },
      {
        question: 'What if some JSON objects are missing a field?',
        answer:
          'Missing keys simply leave that spreadsheet cell empty while keeping the remaining columns aligned.'
      }
    ],
    relatedLinks: [
      { label: 'Prettify JSON', path: '/json/prettify' },
      { label: 'Validate JSON', path: '/json/validateJson' },
      { label: 'CSV to JSON', path: '/csv/csv-to-json' },
      {
        label: 'Format JSON Guide',
        path: '/use-cases/format-and-validate-json'
      }
    ],
    component: lazy(() => import('../pages/tools/json/json-to-csv'))
  },
  {
    slug: 'remove-duplicate-lines-from-list',
    title: 'Remove Duplicate Lines from Text or Lists',
    metaTitle: 'Remove Duplicate Lines Online (Clean Lists Fast) | Toolso.me',
    metaDescription:
      'Deduplicate email lists, keywords, URLs, logs, or CSV lines right in your browser. Preserve order or ignore case with zero server uploads.',
    category: 'string',
    icon: 'lucide:list-checks',
    toolTitle: 'Remove Duplicate Lines',
    toolPath: '/string/remove-duplicate-lines',
    intro:
      'Clean up repeated emails, SEO keyword exports, product SKUs, or pasted log lines directly in your browser in one pass.',
    steps: [
      'Paste your text or list (one item per line) into the input box.',
      'Choose matching options in Settings, such as case sensitivity or whitespace trimming.',
      'Inspect the deduplicated result on the right.',
      'Copy the clean list to your clipboard or download it as a .txt file.'
    ],
    tableHeading: 'Common List Cleanup Workflows',
    tableHeaders: ['List Type', 'Helpful Setting', 'Next Step'],
    tableRows: [
      {
        cells: [
          'Email / contact lists',
          'Trim spaces & ignore case',
          'Sort alphabetically'
        ]
      },
      {
        cells: [
          'Keyword research dumps',
          'Ignore case',
          'Export or split into groups'
        ]
      },
      {
        cells: [
          'URL / sitemap audits',
          'Case-sensitive exact match',
          'Compare with Text Compare'
        ]
      },
      {
        cells: [
          'Repeated error log lines',
          'Trim trailing spaces',
          'Review unique errors quickly'
        ]
      }
    ],
    tips: [
      'Trim leading and trailing spaces first so entries like "apple " and "apple" count as duplicates.',
      'Ignore case for emails and keywords, but keep case sensitivity on for case-sensitive IDs or URL paths.',
      'Follow up with Sort List if you want the cleaned entries arranged A to Z.'
    ],
    faqs: [
      {
        question: 'Does removing duplicates change the order of unique lines?',
        answer:
          'By default, the first occurrence of each line stays in its original order while later duplicates are removed.'
      },
      {
        question: 'Can I paste thousands of lines at once?',
        answer:
          'Yes. Modern browsers deduplicate tens of thousands of plain text lines almost instantaneously in local memory.'
      },
      {
        question: 'Is it safe to clean customer email lists here?',
        answer:
          'Yes. Nothing is sent over the network; processing happens completely inside your browser tab.'
      }
    ],
    relatedLinks: [
      { label: 'Sort List', path: '/list/sort' },
      { label: 'Find Unique Items', path: '/list/find-unique' },
      { label: 'Split Text', path: '/string/split' },
      { label: 'Text Compare', path: '/string/text-compare' }
    ],
    component: lazy(
      () => import('../pages/tools/string/remove-duplicate-lines')
    )
  },
  {
    slug: 'compare-two-texts-side-by-side',
    title: 'Compare Two Texts Side by Side (Diff)',
    metaTitle: 'Compare Two Texts Online (Side-by-Side Diff) | Toolso.me',
    metaDescription:
      'Spot every added, removed, or edited word and line between two drafts, config files, or code snippets right in your browser.',
    category: 'string',
    icon: 'lucide:git-compare',
    toolTitle: 'Text Compare',
    toolPath: '/string/text-compare',
    intro:
      'Quickly catch tiny edits between contract drafts, email revisions, config files, or code snippets without pasting private text into an external server tool.',
    steps: [
      'Paste the original version into the first text panel.',
      'Paste the updated version into the second text panel.',
      'Adjust comparison preferences in Settings if you want to ignore casing or whitespace.',
      'Review highlighted additions and deletions directly in the diff output.'
    ],
    tableHeading: 'Where a Browser Diff Tool Saves Time',
    tableHeaders: ['Document Type', 'What to Look For', 'Tip'],
    tableRows: [
      {
        cells: [
          'Contract / policy drafts',
          'Single changed words or numbers',
          'Check whitespace & punctuation diffs'
        ]
      },
      {
        cells: [
          'Environment / YAML configs',
          'Missing keys or trailing spaces',
          'Ignore blank lines if reformatted'
        ]
      },
      {
        cells: [
          'Code snippet reviews',
          'Exact line changes',
          'Format JSON first with Prettify JSON'
        ]
      },
      {
        cells: [
          'Essay & copy edits',
          'Sentence-level revisions',
          'Paste plain text for clean diffs'
        ]
      }
    ],
    tips: [
      'For minified JSON files, run both copies through Prettify JSON first so diffs show per-key changes instead of one giant line.',
      'Strip rich formatting by pasting as plain text (Ctrl+Shift+V) when comparing documents copied from Word or Google Docs.',
      'Double-check subtle invisible characters using Hidden Character Detector if two lines look identical yet still differ.'
    ],
    faqs: [
      {
        question: 'Can I compare private legal or work drafts safely?',
        answer:
          'Yes. Comparison runs locally inside your browser tab with no network upload.'
      },
      {
        question:
          'Why does the whole file show as changed when I compare JSON?',
        answer:
          'Different indentation or single-line vs multi-line formatting makes every line look different. Format both with Prettify JSON first or use JSON Comparison.'
      },
      {
        question: 'Does it ignore extra blank lines or capitalization?',
        answer:
          'Check the Settings panel beneath the editors for comparison mode and normalization options.'
      }
    ],
    relatedLinks: [
      { label: 'JSON Comparison', path: '/json/json-comparison' },
      { label: 'Prettify JSON', path: '/json/prettify' },
      {
        label: 'Hidden Character Detector',
        path: '/string/hidden-character-detector'
      },
      {
        label: 'Remove Duplicate Lines',
        path: '/string/remove-duplicate-lines'
      }
    ],
    component: lazy(() => import('../pages/tools/string/text-compare'))
  },
  {
    slug: 'convert-unix-timestamp-to-date',
    title: 'Convert Unix Timestamp to Human Date',
    metaTitle: 'Unix Timestamp to Date Converter (UTC & Local) | Toolso.me',
    metaDescription:
      'Convert Unix epoch timestamps in seconds or milliseconds to readable UTC and local dates, or turn any date back into an epoch timestamp.',
    category: 'time',
    icon: 'lucide:clock',
    toolTitle: 'Convert Unix Timestamp to Date',
    toolPath: '/time/convert-unix-to-date',
    intro:
      'Working with API logs, JWT exp claims, or database fields full of 10-digit and 13-digit epoch numbers? Decode them instantly into readable UTC and local timestamps.',
    steps: [
      'Paste a Unix timestamp (10-digit seconds or 13-digit milliseconds) into the input box.',
      'Check whether your input is measured in seconds or milliseconds.',
      'Read the formatted UTC and local timezone date output.',
      'Copy the formatted timestamp for your logs, docs, or debugging notes.'
    ],
    tableHeading: 'Unix Epoch Reference Lengths',
    tableHeaders: ['Digits', 'Unit', 'Common Source'],
    tableRows: [
      {
        cells: [
          '10 digits (e.g. 1735689600)',
          'Seconds',
          'JWT exp/iat, Linux shell, Python time.time()'
        ]
      },
      {
        cells: [
          '13 digits (e.g. 1735689600000)',
          'Milliseconds',
          'JavaScript Date.now(), Java, Node.js APIs'
        ]
      },
      {
        cells: [
          '16 digits',
          'Microseconds',
          'High-precision analytics & database logs'
        ]
      },
      { cells: ['0', 'Epoch start', '1970-01-01T00:00:00Z (UTC)'] }
    ],
    tips: [
      'If a timestamp converts to the year 56,000+, it is in milliseconds instead of seconds (or vice versa if it reads January 1970).',
      'Always share log timestamps in UTC ISO-8601 format when collaborating across time zones.',
      'For Discord chat timestamps that adapt per viewer timezone, try the Discord Timestamp tool.'
    ],
    faqs: [
      {
        question:
          'What is the difference between 10-digit and 13-digit Unix timestamps?',
        answer:
          '10-digit timestamps count whole seconds since January 1, 1970 (UTC). 13-digit timestamps count milliseconds (1,000x finer precision), commonly used in JavaScript.'
      },
      {
        question: 'Does a Unix timestamp include a timezone?',
        answer:
          'No. Epoch timestamps always represent UTC. Any local date shown is simply that exact UTC instant converted to your browser timezone.'
      },
      {
        question: 'What does a negative Unix timestamp mean?',
        answer:
          'Negative values represent dates earlier than January 1, 1970 UTC.'
      }
    ],
    relatedLinks: [
      { label: 'Time Between Dates', path: '/time/time-between-dates' },
      { label: 'Discord Timestamp', path: '/time/discord-timestamp' },
      { label: 'Crontab Guru', path: '/time/crontab-guru' },
      {
        label: 'Date Weekday Calculator',
        path: '/time/date-weekday-calculator'
      }
    ],
    component: lazy(() => import('../pages/tools/time/convert-unix-to-date'))
  },
  {
    slug: 'share-text-phone-to-pc',
    title: 'Send Text from Phone to PC Online',
    metaTitle: 'Send Text from Phone to PC (Free, No Login) | Toolso.me',
    metaDescription:
      'Transfer links, notes, OTPs, and code snippets between your phone and laptop using a 6-digit PIN or QR code. No app install or messaging account required.',
    category: 'transfer',
    icon: 'lucide:smartphone',
    toolTitle: 'Online Clipboard',
    toolPath: '/online-clipboard',
    intro:
      'Stop emailing links to yourself or logging into WhatsApp Web on a shared laptop. Paste any text or snippet below to get a 6-digit PIN and scannable QR code that opens on your PC or phone in seconds.',
    steps: [
      'Paste your link, note, command, or code snippet into the Text box (or tap Send Clipboard to pull directly from your clipboard).',
      'Pick an expiry window of 15 minutes, 1 hour, or 24 hours. Turn on Delete after reading for one-time notes.',
      'Click Send Text to generate a 6-digit PIN and a QR code.',
      'On the receiving device, scan the QR code with your phone camera or open toolso.me/online-clipboard, switch to Retrieve, and enter the 6 digits.'
    ],
    tableHeading: 'Phone-to-PC Transfer Methods Compared',
    tableHeaders: [
      'Method',
      'Account Needed',
      'Works Cross-OS',
      'Auto-Expires'
    ],
    tableRows: [
      {
        cells: [
          'Toolso.me Online Clipboard',
          'No',
          'Yes (Android, iOS, Windows, Mac, Linux)',
          'Yes (15m to 24h or burn)'
        ]
      },
      {
        cells: [
          'WhatsApp / Telegram Web',
          'Yes (QR session login)',
          'Yes',
          'No (stays in chat history)'
        ]
      },
      {
        cells: [
          'AirDrop / Nearby Share',
          'No (Wi-Fi/Bluetooth required)',
          'Limited by ecosystem',
          'Manual cleanup'
        ]
      },
      {
        cells: [
          'Emailing yourself',
          'Yes (exposes inbox on shared PC)',
          'Yes',
          'No (sits in sent/inbox)'
        ]
      }
    ],
    tips: [
      'On a college lab or library computer, typing a 6-digit PIN avoids signing into your personal Google or WhatsApp account.',
      'For long URLs with query strings, scanning the QR code avoids typos completely.',
      'Download the clip as a .txt file on the receiving PC if you want to keep a local copy after expiry.'
    ],
    faqs: [
      {
        question: 'Do both devices need to be on the same Wi-Fi network?',
        answer:
          'No. Online Clipboard works over the internet, so you can send text from mobile data on your phone to a wired desktop PC or college lab computer.'
      },
      {
        question: 'How long does my text stay available?',
        answer:
          'Only for the expiry window you select (15 minutes, 1 hour, or 24 hours). After that, it is wiped automatically, or immediately if you enable Delete after reading or click Delete Now.'
      },
      {
        question: 'Do I need to install an app or sign up?',
        answer:
          'No. Everything runs right in the browser on Android, iOS, Windows, macOS, and Linux with no account required.'
      }
    ],
    relatedLinks: [
      { label: 'Online Clipboard', path: '/online-clipboard' },
      { label: 'Create QR Code', path: '/image-generic/qr-code' },
      { label: 'Prettify JSON', path: '/json/prettify' },
      { label: 'Compare Two Texts', path: '/string/text-compare' }
    ],
    component: lazy(() =>
      import('../pages/online-clipboard/EmbeddedClipboard').then((m) => ({
        default: m.ClipboardTextEmbed
      }))
    )
  },
  {
    slug: 'transfer-screenshots-between-devices',
    title: 'Transfer Screenshots & Images Between Devices',
    metaTitle: 'Transfer Screenshots Between Phone & PC (Free) | Toolso.me',
    metaDescription:
      'Send screenshots, photos, and quick image captures between your laptop and phone with a 6-digit PIN or QR code. Supports Ctrl+V paste and auto-expiry.',
    category: 'transfer',
    icon: 'lucide:image-up',
    toolTitle: 'Online Clipboard',
    toolPath: '/online-clipboard',
    intro:
      'Moving a screenshot from a desktop to your phone or sending a whiteboard photo from your phone to a laptop should not require a USB cable or cloud drive folder. Paste or drop up to 3 images below and pull them straight to your other screen.',
    steps: [
      'Capture your screenshot or pick up to 3 photos (max 5 MB per file, 10 MB total per clip).',
      'Press Ctrl+V directly inside the drop zone to paste a screenshot from your clipboard, or drag and drop image files.',
      'Keep Auto-compress enabled if you want faster uploads on mobile data, choose an expiry window, and click Send Image(s).',
      'Scan the QR code on your phone or enter the 6-digit PIN under Retrieve to preview and download the image.'
    ],
    tableHeading: 'Online Clipboard Image Transfer Limits',
    tableHeaders: ['Limit / Setting', 'Value', 'Notes'],
    tableRows: [
      {
        cells: [
          'Max files per clip',
          '3 images',
          'Bundle related screenshots under one PIN'
        ]
      },
      {
        cells: [
          'Max size per image',
          '5 MB',
          'Auto-compress shrinks large PNG screenshots'
        ]
      },
      {
        cells: [
          'Total clip size cap',
          '10 MB',
          'Covers 2 to 3 phone photos or crisp UI captures'
        ]
      },
      {
        cells: [
          'Retention window',
          '15m / 1h / 24h',
          'Deletes automatically once the timer ends'
        ]
      }
    ],
    tips: [
      'Take a region screenshot (Win+Shift+S or Cmd+Control+Shift+4) and immediately press Ctrl+V on this page without saving a temp file first.',
      'Use an optional note in the caption box below the uploader to label which screenshot is which when sending multiple captures.',
      'Need smaller files for an online form after transferring? Run them through Compress Image to 50KB locally.'
    ],
    faqs: [
      {
        question: 'Does pasting a screenshot reduce image quality?',
        answer:
          'When Auto-compress is checked, large images are optimized for faster mobile transfer. Uncheck Auto-compress if you need the original untouched file bytes (up to 5 MB per image).'
      },
      {
        question:
          'Can I preview an image before downloading it on the other device?',
        answer:
          'Yes. After entering the 6-digit PIN or scanning the QR code, image attachments show a Preview button alongside Download so you can confirm the right image first.'
      },
      {
        question: 'Can I send a PDF or ZIP instead of screenshots?',
        answer:
          'Yes. Switch to the Files card above the uploader to attach documents or small archives up to 5 MB each (10 MB total). Executable and HTML files are blocked when unencrypted for safety.'
      }
    ],
    relatedLinks: [
      { label: 'Online Clipboard', path: '/online-clipboard' },
      { label: 'Compress Images', path: '/image-generic/compress' },
      { label: 'Resize Image', path: '/image-generic/resize' },
      {
        label: 'Extract Text from Screenshot (OCR)',
        path: '/use-cases/extract-text-from-screenshot'
      }
    ],
    component: lazy(() =>
      import('../pages/online-clipboard/EmbeddedClipboard').then((m) => ({
        default: m.ClipboardImageEmbed
      }))
    )
  },
  {
    slug: 'copy-paste-into-vm-rdp',
    title: 'Copy & Paste Text into VM, RDP, or Lab PCs',
    metaTitle:
      'Copy & Paste into VM, RDP & Blocked Clipboard Sessions | Toolso.me',
    metaDescription:
      'Move commands, SSH keys, error logs, and config snippets into a virtual machine, RDP session, or college lab PC when shared clipboard is disabled.',
    category: 'transfer',
    icon: 'lucide:monitor',
    toolTitle: 'Online Clipboard',
    toolPath: '/online-clipboard',
    intro:
      'Remote desktops, Citrix workspaces, cloud browser labs, and VirtualBox or VMware guests often disable bidirectional clipboard sharing. Send your command or snippet below, then pull it inside the remote browser with a short 6-digit PIN.',
    steps: [
      'On your host machine, paste the shell command, script, JSON payload, or error log into the Text box.',
      'Select 15m expiry and check Delete after reading so temporary setup snippets vanish the moment the VM retrieves them.',
      'Click Send Text and keep the 6-digit PIN visible on your host monitor.',
      'Inside the VM or RDP browser, open toolso.me/online-clipboard, switch to Retrieve, type the 6 digits, and click Copy Text.'
    ],
    tableHeading: 'Common Remote Sessions Where Clipboard Breaks',
    tableHeaders: ['Environment', 'Why Paste Fails', 'Best Toolso.me Setting'],
    tableRows: [
      {
        cells: [
          'Windows RDP / Citrix',
          'Clipboard redirection disabled by IT policy',
          '15m + Delete after reading'
        ]
      },
      {
        cells: [
          'VirtualBox / VMware Guest',
          'Guest Additions not installed yet',
          '15m plain text PIN (easy to type)'
        ]
      },
      {
        cells: [
          'Browser Cloud Labs & VMs',
          'Nested iframe blocks Ctrl+V events',
          'PIN retrieve + Copy Text button'
        ]
      },
      {
        cells: [
          'College / Library Lab PC',
          'No personal email or chat account logged in',
          '6-digit PIN + Delete Now after use'
        ]
      }
    ],
    tips: [
      'Use Delete after reading whenever pasting API config snippets, tokens, or temporary setup commands into a remote session.',
      'Keep Encrypt (QR/Link) turned off only when you need to type a 6-digit PIN manually inside a VM that cannot scan QR codes; otherwise share the full encrypted link.',
      'For large config files or log bundles, use the Files mode to move up to 3 files (5 MB each) instead of wrestling with line wrapping.'
    ],
    faqs: [
      {
        question:
          'Does this preserve indentation and newlines for code or YAML?',
        answer:
          'Yes. Text clips are stored and returned as exact UTF-8 strings with spaces, tabs, and line breaks preserved so pasted Python, YAML, or shell scripts stay valid.'
      },
      {
        question:
          'Why should I avoid logging into email or Slack on a shared lab PC?',
        answer:
          'Signing into personal accounts on shared lab computers risks leaving active browser sessions behind. A disposable 6-digit PIN passes just the snippet you need with zero login.'
      },
      {
        question: 'Can I retrieve the same clip inside multiple VMs?',
        answer:
          'Yes, as long as you leave Delete after reading unchecked. The 6-digit PIN stays active until the expiry timer ends or you manually click Delete Now.'
      }
    ],
    relatedLinks: [
      { label: 'Online Clipboard', path: '/online-clipboard' },
      { label: 'Format & Validate JSON', path: '/json/prettify' },
      { label: 'Base64 Encode / Decode', path: '/string/base64' },
      { label: 'Compare Two Texts', path: '/string/text-compare' }
    ],
    component: lazy(() =>
      import('../pages/online-clipboard/EmbeddedClipboard').then((m) => ({
        default: m.ClipboardTextEmbed
      }))
    )
  },
  {
    slug: 'temporary-encrypted-clipboard',
    title: 'Temporary Encrypted Clipboard (Burn After Reading)',
    metaTitle:
      'Temporary Encrypted Clipboard (AES-256 Burn After Read) | Toolso.me',
    metaDescription:
      'Share private text or small files using client-side AES-GCM 256-bit encryption and Burn After Reading. The decryption key stays in the link fragment, never on the server.',
    category: 'transfer',
    icon: 'lucide:shield-check',
    toolTitle: 'Online Clipboard',
    toolPath: '/online-clipboard',
    intro:
      'When you need to pass a sensitive note, config value, or document across devices without leaving a permanent copy in chat history, use the encrypted clipboard below. Encryption happens inside your browser before upload, and the server only holds ciphertext for the chosen expiry window.',
    steps: [
      'Confirm that both Encrypt (QR/Link) and Delete after reading are checked below the input box.',
      'Paste your text or switch to Images / Files to attach small sensitive documents (max 5 MB per file, 10 MB total).',
      'Click Send Text (or Send File(s)) to encrypt locally with AES-GCM 256-bit and generate your QR code and full share link.',
      'Share the QR code or full URL (including the #key=... fragment). The moment the receiver opens and decrypts it, the clip is deleted from storage.'
    ],
    tableHeading: 'Security Properties of Encrypted Clips',
    tableHeaders: ['Protection Layer', 'How It Works', 'What It Prevents'],
    tableRows: [
      {
        cells: [
          'AES-GCM 256-bit E2E',
          'Browser Web Crypto encrypts before upload',
          'Server or storage layer reading plaintext'
        ]
      },
      {
        cells: [
          'URL #hash key fragment',
          'Decryption key stays after # and is never sent in HTTP requests',
          'Access logs capturing the decryption key'
        ]
      },
      {
        cells: [
          'Burn After Reading',
          'Atomic deletion immediately on first successful fetch',
          'Second downloads or lingering copies'
        ]
      },
      {
        cells: [
          'Automatic TTL expiry',
          'Cloudflare Durable Object alarm wipes data at 15m, 1h, or 24h',
          'Forgotten clips sitting around indefinitely'
        ]
      }
    ],
    tips: [
      'If you send only the 6-digit PIN without the #key=... fragment or QR code, the recipient will not be able to decrypt an encrypted clip.',
      'Always click Delete Now from the sender screen if you decide to cancel a clip before the recipient reads it.',
      'For maximum hygiene with credentials, prefer a dedicated password manager for long-term storage and use temporary clips only for one-time handoffs.'
    ],
    faqs: [
      {
        question: 'Can Toolso.me read my encrypted clipboard content?',
        answer:
          'No. When Encrypt (QR/Link) is enabled, your browser encrypts text and files using a randomly generated AES-GCM 256-bit key stored only in the URL #hash fragment. Browsers never send the #hash fragment to the server.'
      },
      {
        question:
          'Why does the encrypted clip require the QR code or full link?',
        answer:
          'A 6-digit PIN only identifies the encrypted record. The decryption key lives in the full share link (#key=...) and QR code so nobody can brute-force or read your encrypted payload from the PIN alone.'
      },
      {
        question: 'Is the clip really deleted after one read?',
        answer:
          'Yes. With Delete after reading enabled, the server removes the clip metadata and stored chunks immediately upon the first successful retrieval, so a second request returns 404 Not Found.'
      }
    ],
    relatedLinks: [
      { label: 'Online Clipboard', path: '/online-clipboard' },
      { label: 'Password Protect a PDF', path: '/pdf/protect-pdf' },
      { label: 'Privacy Policy', path: '/privacy' },
      {
        label: 'Share Text Phone to PC',
        path: '/use-cases/share-text-phone-to-pc'
      }
    ],
    component: lazy(() =>
      import('../pages/online-clipboard/EmbeddedClipboard').then((m) => ({
        default: m.ClipboardEncryptedEmbed
      }))
    )
  }
];
