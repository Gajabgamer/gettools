export interface InfoSectionLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface InfoSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  links?: InfoSectionLink[];
}

export type InfoPageSlug = 'about' | 'privacy' | 'terms' | 'contact';

export interface InfoPageData {
  slug: InfoPageSlug;
  route: `/${InfoPageSlug}`;
  navLabel: string;
  schemaType: 'AboutPage' | 'WebPage' | 'ContactPage';
  metaTitle: string;
  metaDescription: string;
  title: string;
  subtitle: string;
  lastUpdated?: string;
  sections: InfoSection[];
}

export const INFO_LAST_UPDATED = 'December 26, 2026';

export const INFO_PAGES: InfoPageData[] = [
  {
    slug: 'about',
    route: '/about',
    navLabel: 'About',
    schemaType: 'AboutPage',
    metaTitle: 'About Toolsome | Toolso.me',
    metaDescription:
      'Learn how Toolso.me runs 134 free image, PDF, video, audio, text, and developer utilities directly inside your browser without uploading files to a server.',
    title: 'About Toolsome',
    subtitle:
      'Toolsome is the collection of free browser tools at Toolso.me. Resize photos, merge PDFs and format code on your device without creating an account.',
    sections: [
      {
        heading: 'What We Build',
        paragraphs: [
          'Toolso.me brings together more than 130 practical online tools across 14 categories, including image editing, PDF management, video and audio conversion, text cleanup, JSON and CSV formatting, XML parsing, list utilities, number calculators, and timestamp conversion. Alongside the web tools, we publish 23 focused how to guides, an encrypted Online Clipboard, lightweight browser extensions, and original technical articles.',
          'Every utility is free to use without creating an account, installing desktop software, or waiting in a server upload queue.'
        ]
      },
      {
        heading: 'How Local Processing Works',
        paragraphs: [
          'Unlike traditional web converters that upload your documents and photos to a remote server, Toolso.me runs processing directly inside your browser using modern web standards and WebAssembly libraries. Once a tool loads, your files are read, transformed, and exported from your device memory.',
          'Local tools keep file processing on your device. Online Clipboard, Desk sync and optional Groq features in Tables send the information you choose to share.'
        ],
        bullets: [
          'Image resizing, compression, cropping, OCR, and background removal run locally via Canvas, WebAssembly, and browser-based inference.',
          'PDF merging, splitting, rotation, protection, and page rendering run in-browser without uploading documents.',
          'Audio and video trimming and format conversions execute client-side using WebAssembly.',
          'Text, JSON, CSV, XML, list, and date utilities execute instantaneously in JavaScript.'
        ]
      },
      {
        heading: 'Editorial and Quality Standards',
        paragraphs: [
          'Every tool page documents what the utility does, how it executes inside the browser, practical device limits, and how privacy is handled. Guides and blog articles focus on reproducible workflows, accurate technical notes, and real developer or student problems rather than rewritten headlines.',
          'When we reference external experiments or open source projects, we clearly attribute the original source and add independent technical analysis.'
        ]
      },
      {
        heading: 'Why Toolso.me Is Free',
        paragraphs: [
          'Toolso.me is kept free and accessible by maintaining a lightweight static architecture and, where enabled, displaying non-intrusive advertising. We aim to keep ads separated from tool inputs, settings, and download buttons so they never interrupt your work or mimic site controls.'
        ]
      },
      {
        heading: 'Open-Source Roots',
        paragraphs: [
          'Toolso.me builds upon the MIT-licensed open-source OmniTools project. We maintain a focused, English-only interface with streamlined navigation, keyboard search, accessible light and dark themes, and task-specific guides built around real workflows.'
        ],
        links: [
          {
            label: 'Browse All Tools',
            href: '/'
          },
          {
            label: 'Read Guides & Use Cases',
            href: '/guides'
          },
          {
            label: 'OmniTools on GitHub (MIT)',
            href: 'https://github.com/iib0011/omni-tools',
            external: true
          }
        ]
      },
      {
        heading: 'Questions or Suggestions',
        paragraphs: [
          'If you spot a bug, want to suggest a new browser utility, or have a question about how a tool handles a file format, reach out through our Contact page.'
        ],
        links: [{ label: 'Contact Toolsome', href: '/contact' }]
      }
    ]
  },
  {
    slug: 'privacy',
    route: '/privacy',
    navLabel: 'Privacy Policy',
    schemaType: 'WebPage',
    metaTitle: 'Privacy Policy | Toolso.me',
    metaDescription:
      'Read how Toolso.me handles files locally in your browser, uses local storage for preferences, and discloses cookies and third-party advertising such as Google AdSense.',
    title: 'Privacy Policy',
    subtitle:
      'How Toolsome protects your files at Toolso.me and how cookies, storage, and third-party advertising are handled.',
    lastUpdated: INFO_LAST_UPDATED,
    sections: [
      {
        heading: 'Summary',
        paragraphs: [
          'Local tools work without an account. Online Clipboard, optional Tables assistance and Desk sync use online services. We do not sell your personal information.'
        ]
      },
      {
        heading: '1. Local File Processing',
        paragraphs: [
          'All standard conversion, editing, compression, formatting, and analysis tools on Toolso.me execute locally inside your web browser. Files you select or drag into those tools are processed in your browser memory and downloaded directly back to your device. We do not upload, store, inspect, or back up those file contents on our servers.'
        ]
      },
      {
        heading: '1a. Optional Groq assistance in Tables',
        paragraphs: [
          'Tables starts with local commands. Enabling Groq planning sends instructions, column headings, detected types and recent step context through our Cloudflare Worker to Groq. These fields can include sensitive information.',
          'For a single analysis reply, you can separately send a question with column statistics, selected cells or the current sheet. Review the request before sending. Full sheet includes rows hidden by Find and columns excluded from export. We do not use these requests to save a copy of the workbook.'
        ]
      },
      {
        heading: '1b. Online Clipboard (Temporary Transfer Storage)',
        paragraphs: [
          'In a regular Chrome profile with Relay installed, opening the Relay web app moves existing web pairings into the extension. The app and popup then share the device list, inbox and recent sends. Removing the extension clears its local pairings. Disconnect devices before removal to clear their pending transfers.',
          'Relay pairs two browsers after confirmation on both. Each browser stores its own access credential and the shared encryption key. Keep invitation links private. Device names, last activity, optional notification subscriptions and transfer status are stored with your pairing on Cloudflare until you disconnect. Encrypted transfers expire in 15 minutes, one hour or one day. Removing a device clears pending transfers. Copies already saved by the recipient remain available.',
          'Snaps and companion drafts are prepared locally. Connected extensions can open a draft for review. Sending to a paired device encrypts text, files and filenames before upload. A one-time PIN transfer is accessible to anyone with the PIN. Use a secure link or QR for encrypted transfers.',
          'Our optional Online Clipboard (/online-clipboard) uses temporary cloud storage (Cloudflare SQLite Durable Objects) to move text, images, or small files between your devices using a 6-digit PIN or QR code.',
          'All Online Clipboard items automatically delete themselves when the selected expiry window ends (15 minutes, 1 hour, or 24 hours), immediately after reading when Delete after reading is enabled, or immediately when you click Delete Now. When you enable Encrypt (QR / Link only), your browser encrypts text and files locally with AES-GCM 256-bit before uploading; the decryption key stays only inside your share link #fragment and QR code and is never sent to our server.'
        ]
      },
      {
        heading: '1c. Optional Sticky Notes sync',
        paragraphs: [
          'Desk uses a passkey, a random account ID and secure session cookies. Cloudflare Durable Objects store the passkey public credential, session records and notes created in synced Desk or selected for sync. Signing in by itself leaves local extension notes on your device.',
          'Suggested note titles are generated on your device. If you choose to remember page links, exact addresses are stored in the extension on this device. Forget them in Settings. Share a copy creates a separate copy of a note. Review its title, text and optional website before sending it to another app.',
          'Toolso.me can read synced text, manual titles, font and size choices, color, pin, timestamps, revisions and trash status. Synced placement may include the site origin, a page fingerprint and an element selector or label fingerprint. These can reveal browsing context. Choose text-only sync to omit placement. Notes are not end-to-end encrypted.',
          'Files stay in the browser where you add them unless you choose Sync this file. That uploads the file, its name, type and size to Cloudflare under your Desk account. Toolso.me can read these files. Pending uploads can retry when you reopen a note online. Sharing a copy omits its files. You can share a selected file separately.',
          'Synced Desk also stores board names, layouts, connections, paper settings, tags and reminders. A private invitation code can be used once within 24 hours. Invited accounts can view a note or a board, including future board additions. You can allow editing and access to synced files separately. Revoke access in Desk. Recipients can keep copies.',
          'Linking the extension to Board on this device copies notes, attachments, placement details and Trash between the extension and this browser while the device board is open. Disconnecting leaves existing copies in place. This link works separately from account sync.',
          'Anyone with a public board link can read the board and future additions until you revoke the link. Public views exclude synced attachments, private task lists, calendars and focus history. Links and text inside shared notes are visible. People can save copies.',
          'Synced boards store note dates, shapes, widget positions and references to tasks or lists. Completed Board focus history stays in this browser. Voice notes use your microphone when you choose to record and grant access. Recordings follow the same storage and sync choices as other files.',
          'Link titles and display choices can sync with notes. Opening a link or previewing a linked image, PDF or video contacts the provider, which receives your IP address and the requested URL. Board images and ZIP downloads may contain private content. Check them before sharing.',
          'Snapshots are saved locally with a source link when requested. Uploading a screenshot can disclose anything visible on screen. Embedded YouTube and Vimeo players contact those providers when you choose playback.',
          'Trashed notes keep their files until permanent deletion. Copies saved to Pocket, downloaded, backed up or shared are separate. Deleting the original leaves those copies in place.',
          'Active notes remain until you remove them. You can export notes, restore trash for 30 days or delete a note from active storage immediately. Provider backups can retain deleted data during their recovery window. Disconnecting a device ends its access. Offline copies may remain until it reconnects. Sign out of both Desk and the extension on shared computers.'
        ]
      },
      {
        heading: '1d. Optional To-Do sync',
        paragraphs: [
          'To-Do saves tasks locally by default. Desk uses the same passkey account as Sticky Notes. You separately approve access to tasks and choose which tasks to sync. Automatic sync of new extension tasks is optional.',
          'Toolso.me stores tasks created in synced Desk and synced tasks in Cloudflare Durable Objects. We can read titles, subtasks, lists, due dates, completion and star status, timer settings, elapsed time, timestamps, revisions and trash status. Tasks do not use end-to-end encryption.',
          'You can export your tasks or delete them. Tasks stay in trash for up to 30 days unless you permanently delete them sooner. Backups may retain deleted data during recovery windows. Offline copies and pending local changes may remain on disconnected devices. Timer notifications are optional.'
        ]
      },
      {
        heading: '1e. Desk on your home screen',
        paragraphs: [
          'Desk can save public app files in your browser for offline use. Its service worker leaves account sessions and private responses out of this cache.',
          'Items you create under On this device stay in this browser’s IndexedDB, including after you sign out. Anyone with access to this browser profile may see them. Clearing site data can erase them. Use export to keep a backup.',
          'Copy to Desk sends the items you select to your signed-in account. Copies are independent of the local originals. Synced Desk needs an internet connection.'
        ]
      },
      {
        heading: '1f. Timer and optional alerts',
        paragraphs: [
          'Timer stores local sessions and preferences on your device. The web app uses localStorage. A synced timer stores its mode, duration, start time, elapsed time, status, revision and random identifiers in your Desk account on Cloudflare. Toolso.me can read this state. Reset clears the shared session. Lap times stay on your device.',
          'If you turn on background alerts for a synced web timer, Desk stores your browser’s push subscription for your session. The push service receives an encrypted session identifier, revision and alert type. Turn off background alerts or sign out to remove the subscription from Desk.'
        ]
      },
      {
        heading: '2. Browser Storage (localStorage)',
        paragraphs: [
          'Alongside the local timer, Toolso.me uses localStorage for preferences such as the following.'
        ],
        bullets: [
          'Theme preference (light, dark, or system mode).',
          'Bookmarked or favorite tools you pin inside the sidebar.'
        ]
      },
      {
        heading: '3. Cookies and Third-Party Advertising',
        paragraphs: [
          'To keep Toolso.me free to use, we may display advertisements served by third-party advertising partners, including Google AdSense, when advertising is enabled on the site.',
          'Third-party vendors, including Google, use cookies to serve ads based on a user’s prior visits to this website or other websites on the internet. Google’s use of advertising cookies enables it and its partners to serve ads to visitors based on their visit to Toolso.me and/or other sites on the internet.',
          'You may opt out of personalized advertising by visiting Google Ads Settings. Alternatively, you can opt out of a third-party vendor’s use of cookies for personalized advertising by visiting aboutads.info or adjusting cookie controls in your browser settings.'
        ],
        links: [
          {
            label: 'Google Ads Settings',
            href: 'https://adssettings.google.com/',
            external: true
          },
          {
            label: 'How Google Uses Data on Partner Sites',
            href: 'https://policies.google.com/technologies/partner-sites',
            external: true
          },
          {
            label: 'YourAdChoices (aboutads.info)',
            href: 'https://www.aboutads.info/choices/',
            external: true
          }
        ]
      },
      {
        heading: '4. Hosting, Logs, and External Requests',
        paragraphs: [
          'We count extension recommendations seen and opened, product views, download clicks and successful ZIP requests. We group these events by date, product, placement, referral category and country. The report contains no clipboard text, files, note content or search terms. A random token in session storage helps avoid counting repeat downloads. These counts do not measure installs.',
          'Like most websites, our hosting and content delivery network (Cloudflare Workers and Static Assets) automatically processes standard technical request information when your browser loads pages or assets. This may include IP address, browser type, operating system, referring URL, requested path, and timestamp for security, reliability, and abuse prevention.',
          'Some tools may fetch open-source fonts, icons, or WebAssembly runtime files from standard public CDNs when a tool is opened. No user file contents are transmitted in those requests.'
        ]
      },
      {
        heading: '5. Consent for Visitors in the EEA, UK, and California',
        paragraphs: [
          'Where required by law (such as the GDPR in the European Economic Area and UK, or CPRA/CCPA in California), visitors will be presented with appropriate consent choices before non-essential advertising cookies are used for personalized ads. You can also manage or delete cookies directly in your browser at any time.',
          'Because Toolso.me does not collect user accounts or store uploaded files, we generally hold no personal data about your tool usage.'
        ]
      },
      {
        heading: '6. Children’s Privacy',
        paragraphs: [
          'Toolso.me is a general-audience utility platform and is not directed to children under the age of 13. We do not knowingly collect personal information from children.'
        ]
      },
      {
        heading: '7. Third-Party Links',
        paragraphs: [
          'Our pages include links to external documentation, open-source repositories, and third-party services. We are not responsible for the privacy practices or content of external websites, so please review their policies separately.'
        ]
      },
      {
        heading: '8. Changes to This Policy',
        paragraphs: [
          'We may update this Privacy Policy as we add new tools, update hosting providers, or enable advertising services. Any updates will be posted on this page with a revised "Last updated" date.'
        ]
      },
      {
        heading: '9. Contact Us',
        paragraphs: [
          'If you have questions about this Privacy Policy or wish to exercise any applicable privacy rights, please email us via our Contact page.'
        ],
        links: [{ label: 'Contact Toolsome', href: '/contact' }]
      }
    ]
  },
  {
    slug: 'terms',
    route: '/terms',
    navLabel: 'Terms of Service',
    schemaType: 'WebPage',
    metaTitle: 'Terms of Service | Toolso.me',
    metaDescription:
      'Review the terms for using Toolso.me browser utilities, including acceptable use, local file responsibility, warranties, liability limits, and open-source licensing.',
    title: 'Terms of Service',
    subtitle:
      'The straightforward rules and disclaimers that apply when you use Toolso.me and its browser-based utilities.',
    lastUpdated: INFO_LAST_UPDATED,
    sections: [
      {
        heading: '1. Acceptance of Terms',
        paragraphs: [
          'By accessing or using Toolso.me, you agree to these Terms of Service and our Privacy Policy. If you do not agree with any part of these terms, please do not use the website.'
        ]
      },
      {
        heading: '2. Permitted Use',
        paragraphs: [
          'You may use the utilities and guides on Toolso.me free of charge for lawful personal, educational, and commercial tasks. No account registration is required.'
        ]
      },
      {
        heading: '3. Your Files and Backups',
        paragraphs: [
          'Toolso.me processes files locally inside your browser. You remain solely responsible for the files you choose to edit or convert, including verifying that you hold the rights to use them.',
          'Always keep backups of original documents, photos, media, or data files before modifying them, and review exported outputs before submitting them to official portals (such as passport applications, government forms, legal filings, or production code).'
        ]
      },
      {
        heading: '4. Acceptable Use',
        paragraphs: ['When using Toolso.me, you agree not to:'],
        bullets: [
          'Use the site to violate any applicable law or third-party intellectual property right.',
          'Attempt to disrupt, overload, probe, or bypass security controls on the site or its hosting infrastructure.',
          'Run automated bulk scraping that degrades availability for other users.',
          'Misrepresent output from Toolso.me as certified, official, or professionally audited advice.'
        ]
      },
      {
        heading: '5. Advertising and Third-Party Services',
        paragraphs: [
          'Toolso.me may display third-party advertisements (including Google AdSense) and link to third-party resources. Interactions with advertisers or external websites are strictly between you and those third parties, and we are not responsible for their products, claims, or policies.'
        ]
      },
      {
        heading: '6. Open-Source Attribution',
        paragraphs: [
          'Portions of the underlying utility engine are derived from OmniTools under the MIT License. Original copyright notices and MIT license terms are preserved in the project repository.'
        ],
        links: [
          {
            label: 'OmniTools Repository (MIT License)',
            href: 'https://github.com/iib0011/omni-tools',
            external: true
          }
        ]
      },
      {
        heading: '7. Disclaimer of Warranties',
        paragraphs: [
          'Toolso.me is provided on an "as is" and "as available" basis without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, accuracy, or uninterrupted availability. Browser compatibility and device memory limits may affect performance on large files.'
        ]
      },
      {
        heading: '8. Limitation of Liability',
        paragraphs: [
          'To the maximum extent permitted by applicable law, Toolso.me and its operators will not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of data, revenue, or profits resulting from your use of, or inability to use, the site or its tools.'
        ]
      },
      {
        heading: '9. Changes to These Terms',
        paragraphs: [
          'We may update these Terms of Service from time to time. Continued use of Toolso.me after updated terms are posted constitutes acceptance of the revised terms.'
        ]
      },
      {
        heading: '10. Contact',
        paragraphs: [
          'Questions about these Terms of Service can be sent through our Contact page.'
        ],
        links: [{ label: 'Contact Toolsome', href: '/contact' }]
      }
    ]
  },
  {
    slug: 'contact',
    route: '/contact',
    navLabel: 'Contact',
    schemaType: 'ContactPage',
    metaTitle: 'Contact Toolsome | Support and Feedback at Toolso.me',
    metaDescription:
      'Contact the Toolso.me team to report a bug, suggest a new browser tool, ask a privacy question, or discuss partnerships.',
    title: 'Contact Toolsome',
    subtitle:
      'Questions, bug reports, new tool suggestions, or privacy inquiries are always welcome.',
    sections: [
      {
        heading: 'How We Can Help',
        bullets: [
          'Bug reports: Tell us the tool URL, your browser and operating system, and what happened.',
          'Tool requests: Share the format or workflow you want added to Toolso.me.',
          'Guide corrections: Let us know if a reference spec or step can be clearer.',
          'Privacy or legal inquiries: Questions about our Privacy Policy, Terms of Service, or advertising disclosures.',
          'Partnerships and advertising: Business inquiries related to sponsorships or collaborations.'
        ]
      },
      {
        heading: 'Response Expectations',
        paragraphs: [
          'We typically review and respond to messages within 1 to 3 business days. Please do not attach confidential documents, passwords, or sensitive personal files to your email. If a tool behaves unexpectedly on a file, a short description of the file type and size is usually enough to reproduce the issue.'
        ]
      },
      {
        heading: 'Helpful Links',
        links: [
          { label: 'About Toolso.me', href: '/about' },
          { label: 'Privacy Policy', href: '/privacy' },
          { label: 'Terms of Service', href: '/terms' },
          { label: 'Browse All Guides', href: '/guides' }
        ]
      }
    ]
  }
];

export const INFO_PAGES_BY_SLUG: Record<InfoPageSlug, InfoPageData> =
  INFO_PAGES.reduce(
    (acc, page) => {
      acc[page.slug] = page;
      return acc;
    },
    {} as Record<InfoPageSlug, InfoPageData>
  );
