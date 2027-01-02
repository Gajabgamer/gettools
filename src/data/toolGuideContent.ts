export interface ToolFaqItem {
  question: string;
  answer: string;
}

export interface ToolDocOverride {
  overview?: string;
  technicalDetails?: string;
  useCases?: string[];
  privacyNote?: string;
  steps?: string[];
  tips?: string[];
  faqs?: ToolFaqItem[];
  relatedGuideSlug?: string;
  relatedGuideTitle?: string;
}

export interface CategoryDocProfile {
  label: string;
  overview: string;
  engineLabel: string;
  engineDetails: string;
  privacyNote: string;
  limitsNote: string;
  useCases: string[];
  steps: string[];
  tips: string[];
  faqs: ToolFaqItem[];
}

export interface ResolvedToolDocumentation {
  aboutHeading: string;
  aboutParagraphs: string[];
  engineLabel: string;
  technicalDetails: string;
  limitsNote: string;
  privacyNote: string;
  steps: string[];
  tips: string[];
  useCases: string[];
  faqs: ToolFaqItem[];
  relatedGuide?: {
    slug: string;
    title: string;
    href: string;
  };
}

export const CATEGORY_DOCS: Record<string, CategoryDocProfile> = {
  'image-generic': {
    label: 'Image Tools',
    overview:
      'Browser image utilities handle resizing, cropping, compression, background removal, watermarking, QR generation, and optical character recognition without sending photos to a remote upload server. Because processing runs on your own device, you can edit personal photos, identity documents, receipts, and client assets with instant feedback.',
    engineLabel: 'HTML5 Canvas, WebAssembly, and local browser inference',
    engineDetails:
      'Standard operations such as cropping, rotation, opacity changes, color adjustments, and watermarking use the HTML5 Canvas 2D API. Compression and format conversion encode images directly inside browser memory using native encoders and WebAssembly codecs. Smart tools such as background removal and text extraction load lightweight models locally inside the tab so pixel data stays private.',
    privacyNote:
      'Your selected images are read into temporary browser memory as Blob or ArrayBuffer objects. No image file is uploaded to a Toolso.me server, stored in a database, or used for analytics. Closing or refreshing the browser tab clears the working memory automatically.',
    limitsNote:
      'Modern desktop browsers handle photos up to 20 to 40 MB smoothly. On mobile devices, very high resolution images (for example 48 megapixel originals) may process faster if resized first because Canvas memory scales with total pixel width multiplied by height.',
    useCases: [
      'Meeting strict upload limits on exam, visa, and job application portals',
      'Preparing clean product photos, profile pictures, and social banners',
      'Adding copyright watermarks before sharing draft work online',
      'Extracting editable text from screenshots, slides, and scanned notes'
    ],
    steps: [
      'Upload or drop an image file from your device into the input panel.',
      'Adjust dimensions, quality, crop area, or visual settings inside the options panel.',
      'Inspect the live preview and confirm the output dimensions or file size.',
      'Download or copy the processed image straight back to your device.'
    ],
    tips: [
      'Keep an untouched copy of your original photo before applying heavy compression or crops.',
      'Use JPG or WebP for photographs and PNG for screenshots, logos, or transparent graphics.',
      'If an output looks slightly soft, raise quality in small steps rather than doubling dimensions.'
    ],
    faqs: [
      {
        question: 'Are my photos uploaded to any server?',
        answer:
          'No. Every image tool runs locally inside your web browser using Canvas and WebAssembly libraries. Your files stay in device memory and are saved directly back to your computer or phone.'
      },
      {
        question: 'Which image formats are supported?',
        answer:
          'Most tools accept common web formats including PNG, JPG, JPEG, and WebP. Tools that convert formats clearly list the exact target format in the options panel.'
      },
      {
        question: 'Why does a large image sometimes feel slower on a phone?',
        answer:
          'Browsers allocate uncompressed pixel buffers in RAM while editing. A 12 megapixel photo can occupy roughly 48 MB of memory while open, so mobile devices take a moment longer than desktop computers.'
      }
    ]
  },
  png: {
    label: 'PNG Tools',
    overview:
      'PNG is a lossless image format prized for crisp text, user interface screenshots, diagrams, icons, and transparent backgrounds. Dedicated PNG utilities help reduce heavy file sizes and convert lossy photos into clean PNG output without leaving your browser.',
    engineLabel: 'WebAssembly PNG quantization and Canvas encoding',
    engineDetails:
      'Lossless and near lossless PNG optimization reduces redundant color palettes, metadata blocks, and deflate stream overhead inside WebAssembly workers. Conversion routines decode source pixels via the browser image pipeline and re encode clean PNG data streams with full alpha channel support.',
    privacyNote:
      'All PNG compression and format conversions take place inside your browser tab. Screenshots, software dashboards, and design drafts never leave your computer.',
    limitsNote:
      'PNG files are naturally larger than JPG for camera photographs because PNG preserves exact pixel values. If you are optimizing a photographic scene rather than graphics or screenshots, converting to WebP or JPG usually gives a much smaller file.',
    useCases: [
      'Shrinking heavy software screenshots before adding them to docs or blog posts',
      'Keeping sharp edges on logos, icons, and transparent overlays',
      'Converting JPG images into a format ready for further lossless editing'
    ],
    steps: [
      'Select one or more PNG or JPG files from your computer.',
      'Choose your compression level or output settings in the options section.',
      'Compare the original and processed file sizes in the preview panel.',
      'Download the final PNG file directly to your device.'
    ],
    tips: [
      'For screenshots with few colors, palette quantization typically saves 50 to 70 percent with virtually no visible change.',
      'Keep transparency intact when exporting logos or UI stickers for web use.'
    ],
    faqs: [
      {
        question: 'Does converting JPG to PNG improve photo sharpness?',
        answer:
          'No. Converting JPG to PNG stops future compression loss if you plan to edit the file repeatedly, yet it cannot restore detail that was already removed when the original JPG was saved.'
      },
      {
        question: 'Does PNG compression keep transparent backgrounds?',
        answer:
          'Yes. The alpha transparency channel is preserved during optimization so logos and cutout graphics stay clean over light or dark surfaces.'
      },
      {
        question: 'Why is my PNG still larger than a JPG of the same photo?',
        answer:
          'PNG uses lossless compression designed for flat colors, sharp lines, and text. Photographs contain thousands of subtle gradients that compress much more efficiently as JPG or WebP.'
      }
    ]
  },
  gif: {
    label: 'GIF Tools',
    overview:
      'Animated GIFs remain the easiest way to drop lightweight visual loops into documentation, pull requests, chat apps, and emails because they autoplay everywhere without a video player. These tools let you build new animations from image sequences and tune playback timing locally.',
    engineLabel: 'Browser Canvas frame decoding and WebAssembly GIF encoding',
    engineDetails:
      'Frames are decoded in browser memory, adjusted for timing or disposal flags, quantized to a 256 color palette per GIF specification, and reassembled into a downloadable animated GIF file using client side workers.',
    privacyNote:
      'Screen recordings, product demos, and frame sequences are encoded entirely inside your device memory without uploading media to external servers.',
    limitsNote:
      'Because GIF supports a maximum of 256 colors per frame and lacks modern inter frame video compression, short loops (under 10 seconds) at moderate dimensions stay crisp and quick to load.',
    useCases: [
      'Creating quick product walkthrough loops for GitHub READMEs and bug reports',
      'Speeding up slow screen captures or slowing down fast tutorial steps',
      'Stitching exported design frames into a shareable animated preview'
    ],
    steps: [
      'Add your animated GIF or select the sequence of images you want to combine.',
      'Set the desired frame speed, delay, or looping preference.',
      'Preview the resulting animation directly in the result panel.',
      'Download the finished GIF file to share anywhere.'
    ],
    tips: [
      'Trim dimensions to 640 or 800 pixels wide to keep GIF sizes friendly for chat and email.',
      'For longer clips or photographic motion, consider WebM or MP4 video instead.'
    ],
    faqs: [
      {
        question: 'Are GIF files processed on a remote server?',
        answer:
          'No. Frame decoding, palette generation, and encoding happen directly in your browser memory.'
      },
      {
        question: 'Why can a GIF look slightly grainy compared to video?',
        answer:
          'The GIF standard limits each frame to 256 colors, which can create mild dithering on smooth gradients or camera footage. Flat UI captures look much sharper.'
      },
      {
        question: 'Does changing speed reduce image quality?',
        answer:
          'Adjusting frame delay modifies timing metadata without scaling the image dimensions, keeping the visual quality closely aligned with the source file.'
      }
    ]
  },
  pdf: {
    label: 'PDF Tools',
    overview:
      'PDF files often carry contracts, tax statements, resumes, academic papers, and bank records that you should not upload to unknown websites. Toolso.me PDF utilities perform merging, splitting, rotation, compression, image extraction, form filling, protection, and page rendering directly inside your browser.',
    engineLabel: 'pdf.js, pdf lib, PDFium WebAssembly, and client side workers',
    engineDetails:
      'Document structure operations manipulate PDF objects, page trees, and cross reference tables inside browser memory. Visual rendering and rasterization run through PDF.js and WebAssembly builds of PDFium and Ghostscript workers, producing crisp page previews and downloadable PDF or PNG exports without server round trips.',
    privacyNote:
      'Your documents never leave your device. Because PDF handling executes locally in WebAssembly and JavaScript, sensitive paperwork, payslips, ID scans, and legal drafts stay strictly inside your computer or phone memory.',
    limitsNote:
      'Desktop browsers typically handle PDFs up to 50 to 100 MB comfortably. Scanned documents made of many high resolution full page photographs use more RAM during compression or conversion than text based PDFs.',
    useCases: [
      'Combining separate invoices, certificates, or assignments into one packet',
      'Extracting specific pages from a long manual or textbook',
      'Converting PDF slides into PNG images for presentations or notes',
      'Adding password protection before emailing confidential records'
    ],
    steps: [
      'Select or drop your PDF document (or multiple files when merging).',
      'Configure page order, page ranges, quality level, or security options.',
      'Wait briefly while the local browser worker processes the document.',
      'Review the output summary and download your updated PDF or image archive.'
    ],
    tips: [
      'Keep an original copy of signed or digitally certified PDFs because editing or merging removes existing digital signatures.',
      'For email attachments, test medium compression first so scanned text stays legible.',
      'Unlock password protected PDFs before combining them with other documents.'
    ],
    faqs: [
      {
        question: 'Is it safe to merge or edit confidential PDFs here?',
        answer:
          'Yes. All PDF operations run locally inside your browser tab. Documents are never transmitted to or stored on a Toolso.me server.'
      },
      {
        question: 'Will editing a PDF preserve selectable text?',
        answer:
          'Structural operations such as merging, splitting, rotating, and password protection preserve original text layers and fonts. Raster tools such as PDF to PNG convert pages into images by design.'
      },
      {
        question: 'Why did my file open slower on the first try?',
        answer:
          'Advanced PDF features download a small WebAssembly engine into your browser cache the first time you open the tool. Subsequent files process much faster.'
      }
    ]
  },
  video: {
    label: 'Video Tools',
    overview:
      'Quick video edits such as trimming dead air, resizing for social apps, rotating sideways phone clips, changing playback speed, or merging short takes rarely require a heavy desktop editor. These browser utilities handle everyday video adjustments cleanly with no watermarks and no account required.',
    engineLabel: 'FFmpeg compiled to WebAssembly in browser workers',
    engineDetails:
      'Video processing runs through WebAssembly builds of FFmpeg inside an isolated Web Worker so the interface stays responsive while frames are processed. Stream copying handles fast cuts where codecs allow, and re encoding handles resizing, cropping, rotation, speed changes, and audio mixing.',
    privacyNote:
      'Video files remain strictly on your device. Large clips are read from local disk into browser worker memory and written straight back out as a downloadable file without uploading over the internet.',
    limitsNote:
      'Because WebAssembly video encoding runs on your device CPU without dedicated server GPUs, short clips under 2 minutes or 100 MB work best. Keep the browser tab active while processing so the browser does not throttle background worker execution.',
    useCases: [
      'Cutting out awkward intros and outros from screen recordings or phone clips',
      'Resizing landscape clips to smaller web friendly dimensions',
      'Rotating accidentally upside down or sideways footage',
      'Combining short video takes or layering background audio'
    ],
    steps: [
      'Drop your video clip (MP4, WebM, or MOV) into the upload area.',
      'Set timestamps, output size, rotation angle, speed multiplier, or audio options.',
      'Start processing and keep the tab open until the worker finishes.',
      'Preview the exported video and download the clean, watermark free file.'
    ],
    tips: [
      'Short clips export dramatically faster than full length recordings.',
      'If a merge fails between clips from different phones, match their resolution or frame rate first.',
      'Use H.264 MP4 output for the widest playback compatibility across phones and browsers.'
    ],
    faqs: [
      {
        question: 'Does Toolso.me add watermarks to exported videos?',
        answer:
          'No. Every video export is completely free of watermarks, branding overlays, or account gates.'
      },
      {
        question: 'Why does video processing take longer than image editing?',
        answer:
          'A single minute of 1080p video at 30 frames per second contains 1,800 individual images plus audio. Encoding that locally on a laptop CPU naturally takes more time than adjusting one still photo.'
      },
      {
        question: 'What video formats work best?',
        answer:
          'Standard MP4 (H.264/AAC), WebM, and MOV clips offer the most reliable decoding and playback in modern desktop browsers.'
      }
    ]
  },
  audio: {
    label: 'Audio Tools',
    overview:
      'Browser audio utilities make it simple to trim recordings, extract soundtracks from video clips, stitch multiple clips together, and adjust playback speed without installing bulky digital audio workstations.',
    engineLabel: 'FFmpeg WebAssembly and Web Audio processing',
    engineDetails:
      'Audio streams are decoded inside a local Web Worker powered by WebAssembly FFmpeg. Sample rates, start and end markers, tempo adjustments, and container muxing execute directly in device memory.',
    privacyNote:
      'Voice memos, interviews, podcast drafts, and music files never leave your computer or phone. Processing occurs offline inside your browser once the page loads.',
    limitsNote:
      'Audio files are much lighter than video, so desktop and modern mobile browsers handle podcasts, voice notes, and music clips quickly. Very long uncompressed WAV recordings consume more memory than MP3 or M4A equivalents.',
    useCases: [
      'Extracting MP3 audio from lecture recordings or webinar videos',
      'Trimming silence at the start and end of voice memos',
      'Speeding up study recordings or slowing down speech for transcription',
      'Joining multiple short voice clips into one continuous track'
    ],
    steps: [
      'Select or drop your audio or video source file.',
      'Choose start and end times, playback speed, or target export format.',
      'Process the clip locally and listen to the preview.',
      'Download the final audio file directly to your device.'
    ],
    tips: [
      'Use MP3 for small, universally playable files and WAV when you want lossless intermediate audio.',
      'Listen to the first few seconds after trimming to confirm the cut lands cleanly between words.'
    ],
    faqs: [
      {
        question: 'Are my voice recordings uploaded anywhere?',
        answer:
          'No. Audio decoding and export run locally inside your browser tab with zero server uploads.'
      },
      {
        question: 'Can I pull audio out of an MP4 video?',
        answer:
          'Yes. Use the Extract Audio tool to isolate the audio track from common video containers directly in your browser.'
      },
      {
        question: 'Does changing speed make voices sound robotic?',
        answer:
          'Moderate adjustments between 0.75x and 1.5x generally stay natural. Extreme shifts above 2x compress audio timing noticeably.'
      }
    ]
  },
  converters: {
    label: 'Converter Tools',
    overview:
      'Format conversion tools bridge incompatibilities between apps, websites, and devices. Whether you need to swap a modern WebP photo for JPG, convert an audio file to MP3, or turn a short clip into an animated GIF, these converters run cleanly in your browser.',
    engineLabel: 'HTML5 Canvas and WebAssembly FFmpeg workers',
    engineDetails:
      'Still image conversions decode through browser image codecs and re encode using native Canvas encoders. Audio and video conversions run inside WebAssembly FFmpeg workers so container formats and codecs transform entirely client side.',
    privacyNote:
      'Files stay strictly on your device during conversion. No source file or exported file is saved to a remote server.',
    limitsNote:
      'Still image conversions complete almost instantaneously. Media conversions scale with file duration and resolution, so shorter clips finish faster on laptops and phones.',
    useCases: [
      'Opening or uploading WebP downloads on legacy forms that only accept JPG',
      'Turning short reaction videos or bug captures into shareable GIFs',
      'Converting rare audio formats into widely supported MP3 or WAV files'
    ],
    steps: [
      'Drop your source file into the converter input panel.',
      'Select your desired output format, quality, or dimension options.',
      'Verify the preview or output details once conversion completes.',
      'Download the newly formatted file right away.'
    ],
    tips: [
      'Converting between two lossy formats (for example JPG to WebP) slightly re encodes pixels, so keep your original file when possible.',
      'Choose WebP for modern websites that prioritize speed and JPG for maximum compatibility with older portals.'
    ],
    faqs: [
      {
        question: 'Is there a daily file limit or sign up requirement?',
        answer:
          'No. Because conversion runs on your own device CPU rather than paid cloud servers, you can convert files freely without creating an account.'
      },
      {
        question: 'Will converting media preserve the original quality?',
        answer:
          'Lossless outputs such as PNG or WAV preserve exact decoded samples, while compressed outputs such as JPG or MP3 trade minor detail for much smaller file sizes.'
      },
      {
        question: 'Do converted files contain tracking watermarks?',
        answer: 'No. Exported files contain only your converted media.'
      }
    ]
  },
  json: {
    label: 'JSON Tools',
    overview:
      'JSON is the backbone of modern web APIs, configuration files, and cloud logs. Developers often paste sensitive webhook payloads or user records into random online formatters without realizing those payloads are logged remotely. Toolso.me JSON utilities validate, prettify, minify, sort, compare, escape, and convert JSON entirely inside your browser.',
    engineLabel: 'Native JavaScript JSON parser and structured diff engine',
    engineDetails:
      'Parsing, validation, formatting, sorting, escaping, and stringification use V8 / browser native JSON routines paired with deterministic key traversal and structural comparison algorithms. No external API calls are made when you paste data.',
    privacyNote:
      'API responses, bearer tokens, webhook logs, and configuration blobs stay inside your local browser tab memory. Nothing is sent over the network, making these tools far safer than server backed formatters.',
    limitsNote:
      'Typical API payloads up to several megabytes format in milliseconds. Extremely large log dumps above 20 to 30 MB may feel smoother in a streaming command line utility such as jq.',
    useCases: [
      'Debugging minified API responses and locating trailing commas or bad quotes',
      'Preparing single line JSON values for environment variables and secrets managers',
      'Converting arrays of JSON objects into CSV spreadsheets for non technical teammates',
      'Comparing two environment configurations side by side before deployment'
    ],
    steps: [
      'Paste raw JSON text or upload a .json file into the input editor.',
      'Adjust indentation, sorting, escaping, or target format settings as needed.',
      'Inspect the formatted result or exact validation feedback immediately.',
      'Copy the cleaned output or download it as a file.'
    ],
    tips: [
      'Strict JSON requires double quotes around keys and string values and does not allow trailing commas or comments.',
      'Mask live secrets and session tokens before pasting screenshots or outputs into chat threads.'
    ],
    faqs: [
      {
        question: 'Is it safe to paste production API responses here?',
        answer:
          'Processing happens locally inside your browser tab without uploading text to a server. Even so, it is good security hygiene to redact live secret keys before sharing formatted snippets elsewhere.'
      },
      {
        question: 'Why does my JavaScript object fail JSON validation?',
        answer:
          'JavaScript allows single quotes, unquoted property names, trailing commas, and undefined values. Standard JSON strictly requires double quoted keys and strings with no trailing commas.'
      },
      {
        question: 'Can I convert nested JSON objects into CSV?',
        answer:
          'Yes. The JSON to CSV utility flattens arrays of objects into spreadsheet columns ready for Excel or Google Sheets.'
      }
    ]
  },
  csv: {
    label: 'CSV Tools',
    overview:
      'CSV files are universal across spreadsheets, databases, CRM exports, and analytics pipelines, yet they break easily when delimiters mismatch, columns shift, or blank rows sneak in. These browser utilities inspect, reshape, convert, and repair CSV datasets instantly on your device.',
    engineLabel: 'Client side RFC 4180 aware CSV parser and transformer',
    engineDetails:
      'Text streams are parsed into row and column matrices in JavaScript with delimiter detection and quote handling, enabling reliable transformations such as swapping columns, transposing rows, finding incomplete records, and exporting JSON, TSV, XML, or YAML.',
    privacyNote:
      'Customer spreadsheets, sales exports, student rosters, and financial tables stay entirely inside your browser memory. No spreadsheet data is transmitted to a remote server.',
    limitsNote:
      'Files with thousands to tens of thousands of rows transform quickly in desktop browsers. Multi hundred megabyte warehouse exports are better handled with Python, DuckDB, or command line scripts.',
    useCases: [
      'Finding malformed rows with missing or extra columns before a database import',
      'Switching comma delimited exports to semicolons or tabs for regional Excel locales',
      'Converting spreadsheet exports into clean JSON, YAML, or XML payloads',
      'Rearranging or transposing columns without opening heavy spreadsheet software'
    ],
    steps: [
      'Paste CSV rows directly or load a .csv file from your computer.',
      'Choose your delimiter, column indices, or target output format.',
      'Review the transformed table text and spot check header alignment.',
      'Copy the clean result or download the updated file.'
    ],
    tips: [
      'Always verify whether values containing commas are wrapped in double quotes.',
      'Run Find Incomplete CSV Records whenever a database importer throws a vague column count error.'
    ],
    faqs: [
      {
        question: 'Will my spreadsheet data be stored online?',
        answer:
          'No. Every CSV utility runs inside your browser tab memory and discards working data when you clear the editor or close the tab.'
      },
      {
        question: 'Why does Excel split my CSV into one column?',
        answer:
          'Some regional versions of Excel expect semicolons instead of commas. Use the Change CSV Separator tool to convert delimiters cleanly.'
      },
      {
        question: 'Can I handle quoted values with commas inside them?',
        answer:
          'Yes. Standard quoted fields are respected when splitting rows into columns so addresses and product names remain intact.'
      }
    ]
  },
  xml: {
    label: 'XML Tools',
    overview:
      'XML powers RSS feeds, SVG assets, sitemaps, Android layouts, and enterprise SOAP APIs. These lightweight browser utilities format unreadable single line XML documents into clean indented trees and verify tag structure locally.',
    engineLabel: 'Browser DOMParser and deterministic XML formatter',
    engineDetails:
      'Validation leverages the native browser XML DOMParser to detect unclosed tags, mismatched attributes, illegal characters, and malformed declarations. Formatting walks nodes cleanly to apply consistent indentation without changing data values.',
    privacyNote:
      'Configuration files, feeds, and sitemaps remain inside your browser tab and are never sent to external servers.',
    limitsNote:
      'Standard feeds, sitemaps, and configuration manifests up to several megabytes format and validate almost instantly.',
    useCases: [
      'Formatting minified sitemap.xml or SOAP payloads for code review',
      'Finding exact line mismatches in broken Android or Maven XML files',
      'Verifying RSS feeds before publishing'
    ],
    steps: [
      'Paste raw XML text into the input panel.',
      'Pick your preferred indentation spacing if formatting.',
      'Check the output panel for clean indented markup or syntax errors.',
      'Copy the valid XML straight back into your editor.'
    ],
    tips: [
      'Special characters such as ampersands inside text values must be escaped as &amp; in valid XML.',
      'Every XML document must contain a single root wrapper element.'
    ],
    faqs: [
      {
        question: 'Does XML validation send my file to an online checker?',
        answer:
          'No. Parsing uses your browser built in XML parser entirely offline.'
      },
      {
        question: 'What is the most common XML syntax error?',
        answer:
          'Unescaped ampersands inside URLs or text nodes and mismatched opening and closing tag names cause the majority of validation failures.'
      },
      {
        question: 'Can I beautify SVG files or sitemap.xml files?',
        answer:
          'Yes. Both SVG graphics and XML sitemaps are valid XML dialects and format cleanly.'
      }
    ]
  },
  string: {
    label: 'Text Tools',
    overview:
      'Everyday writing, editing, and coding involve repetitive text chores: removing duplicate lines, comparing drafts, cleaning invisible Unicode characters, generating URL slugs, encoding Base64 or URL strings, counting words, and fixing capitalization. These fast browser utilities handle text transformations instantly with zero network calls.',
    engineLabel: 'Client side JavaScript string and regular expression engine',
    engineDetails:
      'Transformations execute synchronously in browser memory using Unicode aware regular expressions, native UTF 8 text encoders, cryptographic randomness (for password generation), and line by line diff algorithms.',
    privacyNote:
      'Draft emails, code snippets, logs, and notes stay strictly inside your browser tab. Sensitive text is never transmitted, logged, or stored remotely.',
    limitsNote:
      'Desktop and mobile browsers process tens of thousands of lines smoothly. For multi gigabyte log files, command line tools such as grep, sed, or ripgrep are better suited.',
    useCases: [
      'Comparing two drafts or config files side by side to spot exact edits',
      'Cleaning pasted PDF text, smart quotes, or invisible control characters',
      'Encoding and decoding URL parameters or Base64 strings during debugging',
      'Generating strong random passwords and clean SEO slugs'
    ],
    steps: [
      'Paste or type your text into the input panel.',
      'Choose formatting rules, separators, case style, or comparison options.',
      'Review the updated output live as you adjust settings.',
      'Copy the clean text straight to your clipboard.'
    ],
    tips: [
      'Use Hidden Character Detector when pasted code fails mysteriously despite looking normal.',
      'Trim trailing spaces before comparing two lists or running deduplication.'
    ],
    faqs: [
      {
        question: 'Is my pasted text saved or logged anywhere?',
        answer:
          'No. Text utilities process everything locally inside your browser tab memory with no backend storage.'
      },
      {
        question: 'Do these tools handle emojis and non English scripts?',
        answer:
          'Yes. Modern JavaScript strings operate on UTF 16 code units and utilities are written to handle Unicode characters carefully.'
      },
      {
        question: 'Are generated passwords truly random?',
        answer:
          'The Password Generator relies on the browser Web Crypto API (crypto.getRandomValues) rather than predictable Math.random values.'
      }
    ]
  },
  list: {
    label: 'List Tools',
    overview:
      'Whenever you copy keywords, email addresses, IDs, or todo items from spreadsheets and chat messages, cleaning them manually wastes time. List utilities sort, shuffle, deduplicate, reverse, chunk, wrap, unwrap, and inspect line based collections in seconds.',
    engineLabel: 'Deterministic JavaScript array and Set operations',
    engineDetails:
      'Input text is split by your chosen separator (newline, comma, or custom delimiter), processed with native array, Map, Set, and Fisher Yates shuffle algorithms, and joined cleanly back into structured text.',
    privacyNote:
      'Contact lists, customer IDs, keyword research, and inventory sheets stay strictly inside your browser tab with no uploads.',
    limitsNote:
      'Lists containing up to 100,000 items sort and deduplicate smoothly on modern desktop browsers.',
    useCases: [
      'Wrapping raw IDs in quotes and commas to paste into SQL IN clauses',
      'Splitting huge recipient lists into smaller batches with Chunk List',
      'Finding unique values or spotting the most frequent entries in logs',
      'Randomizing quiz questions, giveaway entries, or test orderings'
    ],
    steps: [
      'Paste your newline or comma separated list into the input box.',
      'Select your delimiter, sort order, batch size, or wrapper characters.',
      'Inspect the cleaned list preview immediately.',
      'Copy or download the finished list for your app or query.'
    ],
    tips: [
      'Enable trimming if copied items include accidental leading or trailing spaces.',
      'Use Find Most Popular to quickly spot noisy error codes or top tags inside pasted logs.'
    ],
    faqs: [
      {
        question: 'Can I use custom delimiters instead of line breaks?',
        answer:
          'Yes. Most list utilities allow you to switch between newlines, commas, semicolons, spaces, or custom separators.'
      },
      {
        question: 'Does sorting respect numbers as well as letters?',
        answer:
          'Where available, you can pick alphabetical, reverse, or numeric sorting so 2 comes before 10.'
      },
      {
        question: 'Is my pasted list private?',
        answer:
          'Yes. Everything executes inside your local browser memory with zero network transfer.'
      }
    ]
  },
  number: {
    label: 'Number & Math Tools',
    overview:
      'From converting storage units and spelling out invoice amounts to generating sequences, random ports, and solving practical engineering formulas, these calculators deliver instant answers right inside your browser without clutter.',
    engineLabel: 'Client side JavaScript arithmetic and Web Crypto randomness',
    engineDetails:
      'Calculations execute immediately using IEEE 754 floating point arithmetic, explicit unit conversion factors (supporting both decimal SI and binary IEC units where relevant), and Web Crypto API randomness for unbiased random number and port generation.',
    privacyNote:
      'Values you enter remain strictly inside your browser tab. No calculations or inputs are sent to a remote server.',
    limitsNote:
      'Standard JavaScript numbers maintain exact integer precision up to 2^53 minus 1. Always double check safety critical engineering or electrical results against official standards before physical installation.',
    useCases: [
      'Converting MB, MiB, GB, and GiB accurately when sizing cloud disks',
      'Writing exact check or invoice amounts using Number to Words',
      'Checking Ohm law values or cable voltage drop for low voltage projects',
      'Generating non privileged random TCP ports during local development'
    ],
    steps: [
      'Enter your starting value, range, or measurement units.',
      'Pick the unit system or formatting preferences in the options panel.',
      'Read the computed answer immediately as values update live.',
      'Copy the result directly into your document, script, or specification.'
    ],
    tips: [
      'Remember that disk manufacturers advertise decimal GB (1,000 MB) while operating systems often display binary GiB (1,024 MiB).',
      'For hardware and electrical calculations, keep a safety margin above minimum calculated wire or power limits.'
    ],
    faqs: [
      {
        question: 'Do calculations work offline once the page loads?',
        answer:
          'Yes. All formulas and conversions execute purely in local JavaScript with zero server dependency.'
      },
      {
        question: 'Why does a 1 TB drive show less than 1,000 GB in Windows?',
        answer:
          'Drive makers measure 1 TB using base 10 (1,000 bytes per KB), whereas Windows labels binary GiB (1,024 bytes per KiB) as GB. Byte Converter shows both clearly.'
      },
      {
        question:
          'Are engineering calculator outputs certified for construction?',
        answer:
          'No. Treat engineering and physics calculators as fast reference estimates and confirm safety critical installations with local electrical or structural codes.'
      }
    ]
  },
  time: {
    label: 'Time & Date Tools',
    overview:
      'Working across UTC servers, Unix epoch timestamps, cron schedules, Discord chat timestamps, and global time zones causes endless off by one bugs. Toolso.me time utilities calculate, convert, and verify dates cleanly inside your browser.',
    engineLabel: 'Native JavaScript Date, Intl.DateTimeFormat, and cron parser',
    engineDetails:
      'Conversions distinguish between 10 digit Unix seconds and 13 digit JavaScript milliseconds, apply exact Gregorian leap year rules, compute elapsed intervals across UTC offsets, and evaluate standard five field cron expressions.',
    privacyNote:
      'Timestamps, schedules, and log dates stay locally inside your browser tab memory.',
    limitsNote:
      'Time zone display reflects your device IANA time zone database. Historical daylight saving transitions depend on your browser operating system data.',
    useCases: [
      'Decoding 10 digit or 13 digit Unix timestamps from API logs and databases',
      'Building Discord timestamp tags that render in each reader local time zone',
      'Checking exact durations between project milestones or incident logs',
      'Translating cryptic cron strings into plain English before deploying jobs'
    ],
    steps: [
      'Enter a timestamp, date, duration, or cron expression.',
      'Select UTC, local time, or output format options.',
      'Check the live converted breakdown and preview.',
      'Copy the formatted date string, cron expression, or Discord tag.'
    ],
    tips: [
      'Unix timestamps with 10 digits represent seconds; 13 digits represent milliseconds.',
      'Store server dates in UTC and format them into local time zones only at display time.'
    ],
    faqs: [
      {
        question:
          'What is the difference between seconds and milliseconds timestamps?',
        answer:
          'Standard POSIX systems, Python, and databases commonly store Unix time in seconds (10 digits today). JavaScript Date.now() stores milliseconds (13 digits). Mixing the two shifts dates by a factor of 1,000.'
      },
      {
        question: 'Do these tools adjust for leap years automatically?',
        answer:
          'Yes. Standard Gregorian leap year rules (divisible by 4, excluding centuries unless divisible by 400) are applied automatically.'
      },
      {
        question: 'Does Discord timestamp syntax work across time zones?',
        answer:
          'Yes. Discord parses the underlying Unix timestamp and shows every viewer the exact date and time converted to their own device time zone.'
      }
    ]
  }
};

export const TOOL_DOC_OVERRIDES: Record<string, ToolDocOverride> = {
  'image-generic/split-to-pages': {
    steps: [
      'Choose a large picture or poster.',
      'Set paper dimensions, units and scale for the printed sheets.',
      'Download the PDF and check the page boundaries before printing.'
    ],
    tips: [],
    faqs: [
      {
        question: 'How can I keep the printed scale consistent?',
        answer:
          'Print every sheet at the same scale. Check one test sheet before printing the complete poster.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ]
  },
  'image-generic/rotate': {
    steps: [
      'Open the image and inspect its orientation.',
      'Choose a rotation method and set the angle.',
      'Check the corners and download the rotated image.'
    ],
    tips: [],
    faqs: [
      {
        question: 'How far should I rotate an upside-down photo?',
        answer:
          'A half turn is 180 degrees. A sideways photo usually needs a quarter turn.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ]
  },
  'image-generic/create-transparent': {
    steps: [
      'Select an image with a solid background.',
      'Choose the color to remove and adjust similarity gradually.',
      'Inspect the cutout and download the transparent PNG.'
    ],
    tips: [],
    faqs: [
      {
        question: 'Why did part of my subject disappear?',
        answer:
          'Reduce the similarity setting if the subject contains shades close to the background color.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ]
  },
  'image-generic/change-opacity': {
    steps: [
      'Choose an image and decide which area should fade.',
      'Set the opacity and check the background options.',
      'Review the visible details and download the copy.'
    ],
    tips: [],
    faqs: [
      {
        question: 'How do I check a faint overlay?',
        answer:
          'Preview it on a background similar to the final design. A light overlay can disappear on white.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ]
  },
  'image-generic/change-colors': {
    steps: [
      'Open an image containing the color to replace.',
      'Choose the source color and its replacement.',
      'Check nearby shades in the result and save the image.'
    ],
    tips: [],
    faqs: [
      {
        question: 'Why are some edges unchanged?',
        answer:
          'Smoothed edges contain a range of shades. A single replacement color may leave lighter boundary pixels.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ]
  },
  'image-generic/crop': {
    steps: [
      'Choose the image and locate the area to keep.',
      'Move the crop region or enter its position and dimensions. Choose a shape.',
      'Check the edges of the crop before downloading.'
    ],
    tips: [],
    faqs: [
      {
        question: 'How do I frame a profile picture?',
        answer:
          'Center the face inside a square and leave a small margin for websites that apply a circular mask.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ]
  },
  'image-generic/editor': {
    steps: [
      'Select an image or paste a screenshot.',
      'Use the editing toolbar to crop, rotate, draw or add text.',
      'Choose Save in the editor to download your edited copy.'
    ],
    tips: [],
    faqs: [
      {
        question: 'How can I keep a watermark inside the picture?',
        answer:
          'Finish cropping and rotating first. Then position the text away from the edges and check it at the final size.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ]
  },
  'pdf/rotate-pdf': {
    steps: [
      'Select the sideways document.',
      'Choose the rotation angle and the pages to turn.',
      'Review the page orientation before downloading the rotated copy.'
    ],
    tips: [],
    faqs: [
      {
        question: 'How can I fix one upside-down sheet?',
        answer:
          'Choose that page alone and rotate it by 180 degrees. Check the neighboring pages before saving.'
      },
      ...CATEGORY_DOCS['pdf'].faqs.slice(0, 1)
    ]
  },
  'pdf/pdf-to-epub': {
    steps: [
      'Choose a PDF with selectable text.',
      'Let the converter prepare the EPUB file.',
      'Download it and check the reading order in an ebook reader.'
    ],
    tips: [],
    faqs: [
      {
        question: 'What happens to two-column layouts?',
        answer:
          'Reflow can change the order of paragraphs. Compare a sample chapter with the PDF before sharing the ebook.'
      },
      ...CATEGORY_DOCS['pdf'].faqs.slice(0, 1)
    ]
  },
  'pdf/extract-image-from-pdf': {
    steps: [
      'Choose a PDF containing pictures.',
      'Inspect the extracted images to find the one you need.',
      'Download the available pictures.'
    ],
    tips: [],
    faqs: [
      {
        question: 'Why is a page missing from the images?',
        answer:
          'Text and vector drawings may have no embedded picture. Use PDF to PNG to capture the entire page.'
      },
      ...CATEGORY_DOCS['pdf'].faqs.slice(0, 1)
    ]
  },
  'pdf/convert-to-pdf': {
    steps: [
      'Select the images in the order you want them to appear.',
      'Choose full size or A4. For A4, adjust orientation and scale.',
      'Review the page layout and download the PDF.'
    ],
    tips: [],
    faqs: [
      {
        question: 'When should I use A4?',
        answer:
          'Choose A4 for a document you intend to print on standard office paper. Use full size to keep the image proportions as the page shape.'
      },
      ...CATEGORY_DOCS['pdf'].faqs.slice(0, 1)
    ]
  },
  'pdf/form-pdf': {
    steps: [
      'Choose the PDF that will serve as your form.',
      'Drag a field onto the page, or choose a field on mobile and tap where it belongs.',
      'Save a copy and open it in a PDF reader to test the fields.'
    ],
    tips: [],
    faqs: [
      {
        question: 'Where should I place a checkbox?',
        answer:
          'Position it beside its label. Check the saved file at normal zoom to make sure the field does not obscure the wording.'
      },
      ...CATEGORY_DOCS['pdf'].faqs.slice(0, 1)
    ]
  },
  'pdf/editor': {
    steps: [
      'Select a PDF and wait for the page preview.',
      'Use the toolbar to add text, highlight a passage or draw on a page.',
      'Check the annotated pages and save a copy from the viewer toolbar.'
    ],
    tips: [],
    faqs: [
      {
        question: 'Can I use a shape to hide confidential text?',
        answer:
          'An annotation can cover content visually while leaving the original text accessible. Use a dedicated redaction tool for confidential material.'
      },
      ...CATEGORY_DOCS['pdf'].faqs.slice(0, 1)
    ]
  },
  'pdf/merge-pdf': {
    steps: [
      'Choose two or more PDFs, or start with one and use Add PDFs.',
      'Drag the files or use the arrows to put them in reading order.',
      'Choose Merge PDF, then download the document or return to Edit order.'
    ],
    tips: [
      'Check for cover sheets and duplicate scans before merging. Each input contributes all its pages.'
    ],
    overview:
      'Use Toolsome to combine two or more PDFs in your browser. Whether you are bundling scanned receipts, assembling job application packets, or joining exported report chapters, pages remain sharp with selectable text preserved.',
    technicalDetails:
      'Merge PDF parses each input file page tree using pdf lib inside browser memory, copies page objects and embedded fonts into a fresh PDF document, and streams out a downloadable binary without touching a remote server.',
    useCases: [
      'Combining cover letter, resume, and portfolio PDFs into one application file',
      'Merging monthly invoices or receipts for accounting review',
      'Joining scanned assignment pages saved from a mobile scanner app'
    ],
    faqs: [
      {
        question: 'How can I fix the order?',
        answer:
          'Choose Edit order on the result screen. Move a document up or down, then merge the files again.'
      },
      {
        question: 'Does merging PDFs reduce text sharpness or image quality?',
        answer:
          'No. Page content streams, vector graphics, and embedded fonts are copied directly without rasterizing pages into images.'
      },
      {
        question: 'Can I merge password protected PDFs?',
        answer:
          'Unlock protected documents first or remove their password before merging, since encrypted page trees cannot be copied without decryption.'
      },
      {
        question: 'How many PDFs can I combine at once?',
        answer:
          'You can combine multiple files depending on available device RAM. Typical desktop browsers merge dozens of standard documents in a few seconds.'
      }
    ],
    relatedGuideSlug: 'merge-pdf-files-privately',
    relatedGuideTitle: 'Merge PDF Files Privately Guide'
  },
  'pdf/split-pdf': {
    steps: [
      'Open the PDF and check its page count.',
      'Enter page numbers or ranges such as 1,3-5 and check the selection count.',
      'Download the extracted pages as a new PDF.'
    ],
    tips: [
      'Count pages from the first sheet, including any unnumbered cover. Printed page labels can differ from the file order.'
    ],
    overview:
      'Break a large PDF into smaller files or pull out only the exact pages you need. This is ideal when a portal asks for one certificate from a scanned packet or when you want to share a single chapter from a long manual.',
    technicalDetails:
      'Split PDF reads page indices from the source document structure using pdf lib and writes selected page ranges into new standalone PDF files in memory, preserving original layout, links, and selectable text.',
    faqs: [
      {
        question: 'Which numbers should I enter?',
        answer:
          'Count pages from the first sheet, including any unnumbered cover. Printed page labels can differ from the file order.'
      },
      {
        question: 'Will splitting alter page formatting or margins?',
        answer:
          'No. Extracted pages retain their original page dimensions, orientation, embedded fonts, and vector crispness.'
      },
      {
        question: 'Is there any limit on file privacy?',
        answer:
          'Every split runs locally in your browser memory, so contracts and tax documents stay on your computer.'
      },
      {
        question: 'Can I pull non consecutive pages like 1, 4, and 7?',
        answer:
          'Yes. Specify individual pages or comma separated ranges to extract exactly the sections you need.'
      }
    ],
    relatedGuideSlug: 'split-pdf-extract-pages',
    relatedGuideTitle: 'Split PDF & Extract Pages Guide'
  },
  'pdf/compress-pdf': {
    steps: [
      'Choose a PDF and note its original size.',
      'Select the compression level for the document.',
      'Download the smaller copy and inspect fine print and diagrams.'
    ],
    tips: [
      'Try medium compression first. Use a lighter setting if small details such as decimal points become hard to read.'
    ],
    overview:
      'Shrink oversized PDF files so they pass strict email attachment limits and online portal caps. Scanned documents and slide decks with large embedded photos typically see the biggest size savings.',
    technicalDetails:
      'Compression runs inside a local WebAssembly worker powered by Ghostscript (gs.js), optimizing embedded raster image resolutions, color streams, and redundant PDF object data without uploading the document to an external cloud queue.',
    faqs: [
      {
        question: 'Which level is best for a scan?',
        answer:
          'Try medium compression first. Use a lighter setting if small details such as decimal points become hard to read.'
      },
      {
        question: 'Why did my text only PDF shrink only slightly?',
        answer:
          'Text only PDFs already store characters compactly as vector paths and font subsets. Large savings happen primarily on PDFs containing high resolution scans or embedded photos.'
      },
      {
        question: 'Will compressed PDFs remain readable?',
        answer:
          'Start with balanced compression settings and inspect small body text and tables before submitting official paperwork.'
      },
      {
        question: 'Does compression upload my document?',
        answer:
          'No. Ghostscript executes locally inside your browser via WebAssembly.'
      }
    ]
  },
  'pdf/pdf-to-png': {
    steps: [
      'Open the document whose pages you need as pictures.',
      'Review the rendered pages in the results.',
      'Save the PNG files you need.'
    ],
    tips: [],
    faqs: [
      {
        question: 'Can I select text in the PNG?',
        answer:
          'PNG stores pixels. Keep the original PDF if you need searchable or selectable text.'
      },
      ...CATEGORY_DOCS['pdf'].faqs.slice(0, 1)
    ],
    overview:
      'Render PDF pages as crisp PNG images for embedding in slide decks, documentation, messaging apps, or design mockups. Each page converts cleanly inside your browser without uploading private slides or contracts.',
    technicalDetails:
      'PDF pages are drawn onto high resolution HTML5 Canvas surfaces via pdf.js and exported as lossless PNG files, packaged conveniently for download.',
    relatedGuideSlug: 'convert-pdf-to-png-images',
    relatedGuideTitle: 'Convert PDF Pages to PNG Guide'
  },
  'pdf/protect-pdf': {
    steps: [
      'Choose the PDF you want to protect.',
      'Enter the opening password and repeat it in the confirmation field.',
      'Download the protected copy and test it in a separate viewer.'
    ],
    tips: [
      'Retain the original in a secure location until you have verified that the new copy opens with your password.'
    ],
    overview:
      'Lock sensitive PDF documents with a password before sending them via email or cloud storage. Protection applies encryption directly inside your browser so neither the file nor your chosen password ever leaves your device.',
    technicalDetails:
      'Encryption runs locally using WebAssembly PDF tooling to apply password based document security before saving the locked PDF output.',
    faqs: [
      {
        question: 'What should I keep after protecting the file?',
        answer:
          'Retain the original in a secure location until you have verified that the new copy opens with your password.'
      },
      {
        question: 'Can you recover my password if I forget it?',
        answer:
          'No. Neither your file nor your password is ever sent to Toolso.me, so store your password safely in a password manager before deleting your unlocked copy.'
      },
      {
        question: 'Does password protection alter visual quality?',
        answer:
          'No. Document content, page layout, and text sharpness remain identical to the input file.'
      },
      {
        question: 'Do standard PDF viewers open the protected file?',
        answer:
          'Yes. Modern browsers, Adobe Acrobat Reader, macOS Preview, and mobile PDF apps prompt for the password before displaying contents.'
      }
    ],
    relatedGuideSlug: 'password-protect-pdf-online',
    relatedGuideTitle: 'Password Protect a PDF Guide'
  },
  'image-generic/compress': {
    steps: [
      'Choose one or more images and check their starting size.',
      'Set the target size in MB and the quality level.',
      'Choose Compress images to compare file sizes and save the result.'
    ],
    tips: [],
    faqs: [
      {
        question: 'Why is the result larger than my upload limit?',
        answer:
          'The size setting is a target. Try smaller pixel dimensions before lowering quality again.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ],
    overview:
      'Reduce photo and screenshot file sizes dramatically while keeping details sharp for websites, emails, and strict form upload limits. Live previews help you dial in the exact balance between clarity and kilobytes.',
    technicalDetails:
      'Browser based encoders recompress image streams locally in memory with adjustable quality levels, dimensions, and output formats. Comparing before and after byte sizes happens instantaneously without network uploads.',
    useCases: [
      'Meeting 50 KB or 100 KB upload limits on government, exam, and visa forms',
      'Improving web page loading speed by trimming oversized hero images',
      'Sending clear photos over email without hitting attachment caps'
    ],
    relatedGuideSlug: 'compress-image-to-50kb',
    relatedGuideTitle: 'Compress Image to 50KB Guide'
  },
  'image-generic/resize': {
    steps: [
      'Select one image or a batch of images.',
      'Choose pixels or percentage. Keep the aspect ratio locked to avoid stretching.',
      'Choose Resize images to compare sizes, then download or adjust the settings.'
    ],
    tips: [
      'For a square profile photo, crop to a square first. Setting both dimensions independently can stretch a face.'
    ],
    faqs: [
      {
        question: 'How do I halve both dimensions?',
        answer:
          'Choose percentage and enter 50. A 1600 × 900 image becomes 800 × 450, with one quarter of the original pixels.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ],
    overview:
      'Use Toolsome to resize photos by width, height or percentage while keeping their proportions. Ideal for passport photos, profile pictures, app icons, and blog thumbnails.',
    technicalDetails:
      'Resampling draws the source bitmap onto a target HTML5 Canvas using high quality browser interpolation before encoding the resized output locally.',
    relatedGuideSlug: 'resize-passport-photo-online',
    relatedGuideTitle: 'Resize Passport & ID Photo Guide'
  },
  'image-generic/remove-background': {
    steps: [
      'Choose a photo with a distinct subject.',
      'Wait for the model to load and separate the foreground.',
      'Inspect the outline and save the transparent PNG.'
    ],
    tips: [
      'The browser may need to fetch model files before it can process the photo.'
    ],
    overview:
      'Separate subjects from cluttered backgrounds directly inside your browser to create transparent PNG cutouts for profile photos, resumes, presentations, and product shots.',
    technicalDetails:
      'An open source segmentation model executes locally through ONNX Runtime Web (using WebAssembly or WebGPU where available). Once the model downloads into browser cache on first run, your image pixels stay entirely on your device.',
    faqs: [
      {
        question: 'Why is the first image slower?',
        answer:
          'The browser may need to fetch model files before it can process the photo.'
      },
      {
        question: 'Why does the first image take longer to process?',
        answer:
          'The segmentation model weights download into your browser cache the first time you run the tool. Subsequent images process much faster locally.'
      },
      {
        question: 'What background format does the exported image use?',
        answer:
          'Cutouts export as PNG files with transparent alpha backgrounds so you can drop them cleanly onto any color or template.'
      },
      {
        question: 'Does this upload my portrait to an AI API?',
        answer:
          'No. Inference runs locally inside your browser tab via ONNX Runtime Web.'
      }
    ],
    relatedGuideSlug: 'remove-image-background-for-profile',
    relatedGuideTitle: 'Remove Image Background Guide'
  },
  'image-generic/image-to-text': {
    steps: [
      'Choose a JPEG or PNG with legible text.',
      'Select the language and choose whether to detect paragraphs.',
      'Compare the recognized text against the original before copying it.'
    ],
    tips: [
      'Similar characters such as O and 0 can be confused. Check dates, amounts and identifiers manually.'
    ],
    overview:
      'Pull editable text directly from screenshots, scanned pages, error dialogs, receipts, and lecture slides using optical character recognition inside your browser.',
    technicalDetails:
      'OCR runs client side in WebAssembly workers without sending screenshots or scanned documents to a cloud transcription service. High contrast, horizontal text produces the highest recognition accuracy.',
    faqs: [
      {
        question: 'Why do some numbers look wrong?',
        answer:
          'Similar characters such as O and 0 can be confused. Check dates, amounts and identifiers manually.'
      },
      {
        question: 'How can I get better OCR accuracy?',
        answer:
          'Crop out distracting margins, make sure text sits horizontally, and use sharp high contrast screenshots rather than blurry angled photos.'
      },
      {
        question: 'Are screenshots sent to a cloud OCR service?',
        answer:
          'No. Recognition executes locally inside your browser tab memory.'
      },
      {
        question: 'Can it handle screenshots of code or error messages?',
        answer:
          'Yes, though you should always double check punctuation, underscores, and lookalike characters such as 0 and O or 1 and l.'
      }
    ],
    relatedGuideSlug: 'extract-text-from-screenshot',
    relatedGuideTitle: 'Extract Text from Screenshot Guide'
  },
  'image-generic/qr-code': {
    steps: [
      'Choose what the code should contain.',
      'Enter the details and adjust the QR settings.',
      'Scan the preview with a phone before downloading it.'
    ],
    tips: [],
    faqs: [
      {
        question: 'How can I improve scanning on paper?',
        answer:
          'Keep a clear light margin around the code and use dark modules. Test a print at its final size.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ],
    overview:
      'Generate crisp, scannable QR codes for URLs, Wi Fi networks, contact details, or short text notes directly inside your browser. Download sharp graphics ready for print posters, slides, or packaging.',
    technicalDetails:
      'QR matrices encode input payloads locally with configurable error correction levels so codes stay reliable even when printed small or slightly scuffed.',
    relatedGuideSlug: 'create-qr-code-for-wifi-or-url',
    relatedGuideTitle: 'Create QR Code for Wi Fi or URL Guide'
  },
  'image-generic/watermark': {
    steps: [
      'Select the pictures to mark.',
      'Choose the filename or enter custom text. Adjust the style and position.',
      'Inspect the mark against both light and dark areas and save the pictures.'
    ],
    tips: [],
    faqs: [
      {
        question: 'How do I label a batch with different names?',
        answer:
          'Choose the filename option. Rename the originals first if the current filenames contain private information.'
      },
      ...CATEGORY_DOCS['image-generic'].faqs.slice(0, 1)
    ],
    overview:
      'Stamp subtle text or logo watermarks onto images to protect drafts, portfolios, proof sheets, and sample documents before sharing them publicly.',
    technicalDetails:
      'Overlay layers render directly onto the HTML5 Canvas with custom opacity, font styling, tiling, or corner positioning before exporting the flattened image file.',
    relatedGuideSlug: 'add-watermark-to-photos',
    relatedGuideTitle: 'Add Watermark to Photos Guide'
  },
  'audio/change-speed': {
    steps: [
      'Open a recording and listen to a short section.',
      'Set a playback speed and choose an output format.',
      'Check speech clarity and save the adjusted track.'
    ],
    tips: [
      'For a lecture, start with a small increase and check a section with numbers.'
    ]
  },
  'audio/loop-audio': {
    steps: [
      'Choose the sound you want to repeat.',
      'Set the loop count and listen across a repeat boundary.',
      'Save the repeated recording.'
    ],
    tips: ['Trim silence from the beginning and end first for a tighter loop.']
  },
  'audio/merge-audio': {
    steps: [
      'Select at least two recordings in playback order.',
      'Check the file list and choose the output format.',
      'Listen across the joins and download the combined track.'
    ],
    tips: [
      'Compare volume levels before joining recordings from different microphones.'
    ]
  },
  'audio/trim': {
    steps: [
      'Choose an audio recording and locate the section to keep.',
      'Set the start and end times and choose the output format.',
      'Listen to both ends before saving the clip.'
    ],
    tips: ['Leave a short pause either side of a spoken sentence.']
  },
  'converters/audio-converter': {
    steps: [
      'Choose an audio file and check that it plays.',
      'Select a format supported by your target device.',
      'Download the converted track and test it on that device.'
    ],
    tips: [
      'Converting a compressed recording to a larger format cannot restore missing detail.'
    ]
  },
  'converters/convert-to-jpg': {
    steps: [
      'Open the images to convert to JPEG.',
      'Choose a quality level and a background for transparent areas.',
      'Check the resulting colors and save the JPEG files.'
    ],
    tips: ['JPEG fills transparent areas with a solid color.']
  },
  'converters/convert-to-webp': {
    steps: [
      'Select one or more pictures.',
      'Adjust WebP quality and background settings.',
      'Inspect thin edges in the converted images and save them.'
    ],
    tips: [
      'Compare file sizes using the same dimensions to judge the conversion.'
    ]
  },
  'converters/video-to-gif': {
    steps: [
      'Choose a video and find the action to animate.',
      'Set the start, end and quality for the clip.',
      'Watch the loop and save the GIF.'
    ],
    tips: ['GIF has no audio track. Keep a video copy if the sound matters.']
  },
  'gif/change-speed': {
    steps: [
      'Open an animated GIF.',
      'Choose the new speed and watch the animation.',
      'Save when the timing feels right.'
    ],
    tips: ['Very short frame delays can play differently across viewers.']
  },
  'gif/images-to-gif': {
    steps: [
      'Select the pictures in frame order.',
      'Choose a timing mode and set the frame rate or delay.',
      'Watch a complete loop and download the animation.'
    ],
    tips: [
      'Images with matching dimensions keep the subject in the same position.'
    ]
  },
  'video/add-audio': {
    steps: [
      'Choose a video, then select the audio track in settings.',
      'Set volume, timing and the way the track combines with the original sound.',
      'Check synchronization before saving the MP4.'
    ],
    tips: [
      'Check both the first and last few seconds if the tracks have different lengths.'
    ]
  },
  'video/change-speed': {
    steps: [
      'Open the video and note its duration.',
      'Set the speed multiplier.',
      'Preview the pacing and download the MP4.'
    ],
    tips: ['At double speed a one-minute recording lasts about 30 seconds.']
  },
  'video/compress': {
    steps: [
      'Choose the source video.',
      'Adjust the compression setting and output width.',
      'Inspect a scene with movement before downloading the MP4.'
    ],
    tips: ['A higher CRF usually reduces file size at the expense of detail.']
  },
  'video/crop-video': {
    steps: [
      'Select a video and locate the subject.',
      'Set the crop origin and the width and height of the retained area.',
      'Check that the subject stays in frame and save the MP4.'
    ],
    tips: ['Preview a frame near each end if the camera moves.']
  },
  'video/flip': {
    steps: [
      'Choose a clip that needs mirroring.',
      'Select the horizontal or vertical orientation.',
      'Check the flipped frame before downloading.'
    ],
    tips: ['Check any lettering in the scene for reversed text.']
  },
  'video/loop': {
    steps: [
      'Open the short video to repeat.',
      'Set the number of loops.',
      'Preview the transition and download the repeated MP4.'
    ],
    tips: ['Trim an unwanted pause before repeating the clip.']
  },
  'video/merge-video': {
    steps: [
      'Choose at least two videos in sequence.',
      'Check their order and wait for the combined preview.',
      'Play through the cuts and save the MP4.'
    ],
    tips: [
      'Matching frame dimensions and orientations help the clips fit together.'
    ]
  },
  'video/resize': {
    steps: [
      'Select the source clip.',
      'Set the target dimensions and decide whether to preserve its proportions.',
      'Inspect the frame and download the resized MP4.'
    ],
    tips: ['Keep the aspect ratio locked to preserve the shape of faces.']
  },
  'video/rotate': {
    steps: [
      'Choose the clip that displays sideways.',
      'Select the rotation angle and check the orientation.',
      'Save the corrected MP4.'
    ],
    tips: ['A quarter turn swaps portrait and landscape orientation.']
  },
  'png/compress-png': {
    steps: [
      'Select the PNG files you need to shrink.',
      'Choose a quality level and size limit. Try dithering for gradients.',
      'Inspect the edges of text and save the compressed PNGs.'
    ],
    tips: [
      'Dithering can smooth color transitions but may increase file size.'
    ],
    relatedGuideSlug: 'compress-png-without-losing-quality',
    relatedGuideTitle: 'Compress PNG Without Losing Quality Guide'
  },
  'png/convert-jgp-to-png': {
    steps: [
      'Choose a JPEG photograph or illustration.',
      'Enable transparency if needed and adjust the target color and similarity.',
      'Review the transparent regions and download the PNG.'
    ],
    tips: ['A higher similarity setting removes a wider range of shades.'],
    relatedGuideSlug: 'convert-jpg-to-png-transparent',
    relatedGuideTitle: 'Convert JPG to PNG Guide'
  },
  'video/trim': {
    steps: [
      'Choose the video and locate the section to keep.',
      'Adjust the start and end controls to mark the clip.',
      'Review the first and last frames and download the MP4.'
    ],
    tips: ['Keep a little footage on both sides if you plan to edit again.'],
    relatedGuideSlug: 'trim-video-without-watermark',
    relatedGuideTitle: 'Trim Video Without Watermark Guide'
  },
  'audio/extract-audio': {
    steps: [
      'Choose a video that contains sound.',
      'Select the format for the extracted track.',
      'Play a sample and download the audio file.'
    ],
    tips: ['A silent video has no soundtrack to extract.'],
    relatedGuideSlug: 'extract-mp3-audio-from-video',
    relatedGuideTitle: 'Extract MP3 Audio from Video Guide'
  },
  'json/prettify': {
    overview:
      'Turn dense single line JSON payloads into clean, indented, easy to read output and catch syntax errors immediately without sending private API responses to a remote server.',
    technicalDetails:
      'Uses native browser JSON.parse and JSON.stringify formatting with configurable indentation depth and clear syntax error reporting for missing quotes, brackets, or trailing commas.',
    relatedGuideSlug: 'format-and-validate-json',
    relatedGuideTitle: 'Format & Validate JSON Guide'
  },
  'json/json-to-csv': {
    relatedGuideSlug: 'convert-json-to-csv-for-excel',
    relatedGuideTitle: 'Convert JSON to CSV for Excel Guide'
  },
  'json/minify': {
    overview:
      'Strip whitespace, indentation, and line breaks from JSON payloads to produce compact single line strings ideal for environment variables, HTTP bodies, and storage configs.',
    technicalDetails:
      'Parses input strictly through native JSON.parse to guarantee structural validity, then re serializes without spacing using JSON.stringify.',
    useCases: [
      'Packing service account JSON credentials into a single line environment variable',
      'Shrinking config payloads embedded inside scripts or CI secrets',
      'Validating structure while removing extra bytes'
    ]
  },
  'json/validateJson': {
    overview:
      'Verify whether a JSON payload, config file, or API response follows strict RFC 8259 JSON syntax before shipping code or triggering a webhook.',
    technicalDetails:
      'Validates input directly inside your browser via native JSON parsing and pinpoints syntax mistakes such as trailing commas, unquoted keys, single quotes, or unclosed brackets.'
  },
  'string/remove-duplicate-lines': {
    relatedGuideSlug: 'remove-duplicate-lines-from-list',
    relatedGuideTitle: 'Remove Duplicate Lines Guide'
  },
  'string/text-compare': {
    relatedGuideSlug: 'compare-two-texts-side-by-side',
    relatedGuideTitle: 'Compare Two Texts Side by Side Guide'
  },
  'string/password-generator': {
    overview:
      'Create strong, unpredictable passwords and passphrases directly inside your browser using cryptographically secure randomness. Customize length, symbols, numbers, and ambiguous character filtering to match any site policy.',
    technicalDetails:
      'Random characters are selected using the browser Web Crypto API (crypto.getRandomValues) rather than Math.random, running completely offline once the page loads so generated passwords never travel over the internet.',
    faqs: [
      {
        question: 'Are generated passwords sent to Toolso.me servers?',
        answer:
          'No. Generation runs purely inside your device browser using Web Crypto APIs. Nothing is transmitted or saved.'
      },
      {
        question: 'How long should a strong password be?',
        answer:
          'Aim for at least 14 to 16 random characters for important accounts, and store unique passwords inside a reputable password manager.'
      },
      {
        question: 'Why avoid similar characters like l, 1, O, and 0?',
        answer:
          'Excluding lookalike characters helps prevent typos whenever you must read and type a temporary password across devices.'
      }
    ]
  },
  'string/base64': {
    overview:
      'Encode plain text into Base64 or decode Base64 strings back into readable text directly inside your browser. Helpful for inspecting HTTP Authorization headers, Kubernetes secrets, data URIs, and JWT segments.',
    technicalDetails:
      'Handles UTF 8 multi byte characters properly before Base64 encoding and decoding, keeping all decoded tokens strictly inside local tab memory.'
  },
  'time/convert-unix-to-date': {
    relatedGuideSlug: 'convert-unix-timestamp-to-date',
    relatedGuideTitle: 'Convert Unix Timestamp to Date Guide'
  },
  'time/crontab-guru': {
    overview:
      'Decode five field cron schedule expressions into clear human readable English and test upcoming run schedules before deploying automated backups, scripts, or CI workflows.',
    technicalDetails:
      'Evaluates minute, hour, day of month, month, and day of week syntax locally including wildcards, step intervals, ranges, and comma separated lists.'
  },
  'time/discord-timestamp': {
    overview:
      'Build Discord timestamp tags that automatically display event times in every reader local time zone. Pick a date and time, choose a display style such as relative countdown or full date, and copy the tag straight into chat.',
    technicalDetails:
      'Converts your selected local date into a 10 digit Unix epoch second value wrapped in Discord native <t:EPOCH:FORMAT> markdown syntax.'
  },
  'number/byte-converter': {
    overview:
      'Convert cleanly between bits, bytes, kilobytes, megabytes, gigabytes, terabytes, and their binary IEC equivalents (KiB, MiB, GiB, TiB) when estimating downloads, storage drives, or cloud billing.',
    technicalDetails:
      'Distinguishes decimal SI base 1000 multipliers from binary base 1024 multipliers and handles bits versus bytes (factor of 8) accurately.'
  },
  'number/generic-calc/ohms-law': {
    overview:
      'Calculate voltage, current, resistance, and electrical power using Ohm law (V = I × R) and Watt law (P = V × I) right in your browser. Ideal for electronics learners, bench testing, and quick circuit sanity checks.',
    technicalDetails:
      'Solves missing DC circuit parameters from any two known inputs and updates derived power and unit conversions instantaneously.'
  },
  'number/generic-calc/cable-voltage-drop': {
    overview:
      'Estimate voltage drop along a copper or aluminum cable run based on length, wire gauge, current draw, and supply voltage so connected devices stay within healthy operating tolerances.',
    technicalDetails:
      'Applies conductor resistivity across round trip run length to estimate volt loss and percentage drop. Always confirm final wire sizing against local electrical codes before installation.'
  },
  'number/generic-calc/area-sphere': {
    overview:
      'Compute the total surface area of a sphere (4πr²) instantly from its radius or diameter for geometry homework, manufacturing estimates, and tank coating calculations.',
    technicalDetails:
      'Evaluates surface area using double precision Math.PI arithmetic in browser memory with support for flexible length units.'
  },
  'number/generic-calc/volume-sphere': {
    overview:
      'Calculate the internal volume of a sphere (4/3 × πr³) quickly from its radius or diameter for physics exercises, storage planning, and 3D modeling checks.',
    technicalDetails:
      'Applies exact cubic radius scaling using double precision floating point math right inside your browser tab.'
  },
  'number/generic-calc/slackline-tension': {
    overview:
      'Estimate line tension forces on a slackline setup using span length, sag amount, and rider weight so riggers can understand how shallow sag dramatically multiplies anchor load.',
    technicalDetails:
      'Uses standard static equilibrium approximation (T ≈ W × L / (4 × s)) to illustrate force amplification. Always verify outdoor rigging hardware ratings with qualified safety margins.'
  }
};

function cleanSentence(text: string): string {
  const trimmed = String(text || '').trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

const speechSteps: Record<string, string[]> = {
  'audio/voice': [
    'Choose an audio or video file, or select Record to use your microphone.',
    'Select the spoken language. The first time you use a language, your browser downloads its speech model.',
    'Transcribe the file or stop recording. Click a timestamp to check a passage and edit the words.',
    'Copy the transcript or download text, subtitles or timed JSON.'
  ],
  'audio/speech-to-text': [
    'Choose the language you will speak.',
    'Select Start recording and allow microphone access.',
    'Speak, stop and review the transcript. Copy the words or save a file.'
  ],
  'audio/voice-recorder': [
    'Leave transcription off for a recording only, or choose a spoken language.',
    'Start recording and check the microphone level.',
    'Stop and play it back. Choose Save recording to download the WAV.'
  ],
  'audio/audio-to-text': [
    'Choose an audio file.',
    'Select the spoken language and click Transcribe.',
    'Select a timestamp to listen, correct the text and copy or download it.'
  ],
  'audio/language-detector': [
    'Choose a clip with clear speech.',
    'Select Detect language to analyse a short sample.',
    'Review the suggestions and select a language to transcribe the full clip.'
  ],
  'video/video-to-text': [
    'Choose a video with a spoken audio track.',
    'Select the language and click Transcribe.',
    'Use the timestamps to check the video, then copy or save the transcript.'
  ],
  'video/subtitle-generator': [
    'Choose a video or audio file and its spoken language.',
    'Select Generate subtitles and review the timed captions.',
    'Correct the text and timing beside the preview. Choose SRT or VTT and download the file.'
  ],
  'video/subtitle-editor': [
    'Choose an SRT or VTT file, or drop it into the editor.',
    'Edit the captions and timestamps. Optionally add a video or audio track to check playback.',
    'Shift all captions together if needed, then download SRT or VTT.'
  ]
};

function voiceGuide(
  key: string,
  title: string,
  description: string
): ResolvedToolDocumentation | undefined {
  if (key === 'string/indian-transliterator')
    return {
      aboutHeading: 'About ' + title,
      aboutParagraphs: [description],
      engineLabel: 'Sanscript',
      technicalDetails:
        'The converter maps letters between scripts in this browser. The words keep their original meaning and language.',
      limitsNote:
        'Roman spelling varies. Check names and mixed-language phrases before sharing.',
      privacyNote: 'Your text stays in the browser.',
      steps: [
        'Select the script and direction.',
        'Paste your text or try the example.',
        'Check the spelling in the result and select Copy result.'
      ],
      tips: [
        'Choose To Roman letters for a Hindi transcript.',
        'Use ITRANS spelling when converting back to an Indian script.'
      ],
      useCases: [
        'Write Hindi speech in Roman letters',
        'Check pronunciation while reading'
      ],
      faqs: [
        {
          question: 'Does this translate Hindi into English?',
          answer: 'No. For example, नमस्ते becomes namaste.'
        }
      ]
    };
  const steps = speechSteps[key];
  if (!steps) return;
  if (key === 'video/subtitle-editor')
    return {
      aboutHeading: 'About ' + title,
      aboutParagraphs: [description],
      steps,
      engineLabel: 'SubRip and WebVTT',
      technicalDetails:
        'The editor reads timed text locally and can play a matching audio or video file alongside it.',
      privacyNote: 'Your subtitles and preview media stay in this browser.',
      limitsNote:
        'Use UTF-8 text files. Preview styling stays in the editor. SRT does not carry WebVTT positioning or styles.',
      tips: [
        'Select a caption number to preview it.',
        'Use a negative time shift if your subtitles appear late.'
      ],
      useCases: [
        'Correct names in automatic captions',
        'Resync subtitles after a cut',
        'Convert SRT to VTT'
      ],
      faqs: [
        {
          question: 'Do I need the original video?',
          answer:
            'No. You can edit and download captions with just the subtitle file.'
        },
        {
          question: 'How do I make captions from speech?',
          answer:
            'Choose Generate subtitles and open the audio or video file to create a timed draft.'
        }
      ]
    };
  const detector = key === 'audio/language-detector';
  return {
    aboutHeading: 'About ' + title,
    aboutParagraphs: [description],
    engineLabel: detector ? 'TinyLID' : 'TinyASR',
    technicalDetails: detector
      ? 'The detector compares a short speech sample with its supported languages. Scores are estimates.'
      : 'Speech recognition runs in your browser using WebAssembly. Recording without transcription needs no speech model.',
    limitsNote:
      'Audio support depends on the browser. Long files use more memory. Split a recording into shorter clips if it cannot open.',
    privacyNote:
      'The browser downloads language files from Hugging Face. Voice processes recordings on this device. Save locally keeps a copy in this browser.',
    steps,
    tips: detector
      ? [
          'Use a section with one speaker and minimal background music.',
          'Check the suggested language before downloading its speech model.'
        ]
      : [
          'For better results, use clear speech with little background noise.',
          'Review names, dates and numbers before sharing.'
        ],
    useCases: detector
      ? [
          'Identify an unfamiliar voice message',
          'Choose the right transcription language'
        ]
      : [
          'Review lecture recordings',
          'Capture spoken ideas',
          'Find a passage in an interview'
        ],
    faqs: [
      {
        question: 'Can I work offline?',
        answer:
          'Select Offline mode while connected and download the models you need first. Clearing site data removes cached models and saved sessions.'
      },
      {
        question: 'Where are my sessions?',
        answer:
          'Select Saved recordings below the tool. Only recordings you explicitly save are kept in this browser profile.'
      }
    ]
  };
}

export function getToolDocumentation(input: {
  category: string;
  slug: string;
  title: string;
  description: string;
}): ResolvedToolDocumentation {
  const cat = CATEGORY_DOCS[input.category] || CATEGORY_DOCS.string;
  const cleanSlug = input.slug.replace(/^\/+|\/+$/g, '');
  const voice = voiceGuide(
    input.category + '/' + cleanSlug,
    input.title,
    input.description
  );
  if (voice) return voice;
  const override =
    TOOL_DOC_OVERRIDES[`${input.category}/${cleanSlug}`] ||
    TOOL_DOC_OVERRIDES[cleanSlug] ||
    {};

  const descClean = cleanSentence(input.description);
  const aboutParagraphs: string[] = [];

  if (override.overview) {
    aboutParagraphs.push(override.overview);
  } else if (descClean) {
    aboutParagraphs.push(
      `${input.title} helps you accomplish this task quickly right inside your browser. ${descClean} Everything executes locally without account sign ups, file upload queues, or watermarks.`
    );
  } else {
    aboutParagraphs.push(
      `${input.title} runs directly inside your web browser so you can finish everyday work fast without installing extra software or uploading files to a remote server.`
    );
  }

  aboutParagraphs.push(cat.overview);

  const defaultFaqs: ToolFaqItem[] = [
    {
      question: `Is ${input.title} free to use?`,
      answer: `Yes. ${input.title} is free to use in your browser with no account required, no hidden watermarks, and no daily cap on standard local tasks.`
    },
    ...cat.faqs.slice(0, 2)
  ];

  const relatedGuide =
    override.relatedGuideSlug && override.relatedGuideTitle
      ? {
          slug: override.relatedGuideSlug,
          title: override.relatedGuideTitle,
          href: `/use-cases/${override.relatedGuideSlug}`
        }
      : undefined;

  return {
    aboutHeading: `About ${input.title}`,
    aboutParagraphs,
    engineLabel: cat.engineLabel,
    technicalDetails: override.technicalDetails || cat.engineDetails,
    limitsNote: cat.limitsNote,
    privacyNote: override.privacyNote || cat.privacyNote,
    steps: override.steps || cat.steps,
    tips: override.tips || cat.tips,
    useCases: override.useCases || cat.useCases,
    faqs: override.faqs || defaultFaqs,
    relatedGuide
  };
}

export function getCategoryDocumentation(category: string): CategoryDocProfile {
  return CATEGORY_DOCS[category] || CATEGORY_DOCS.string;
}
