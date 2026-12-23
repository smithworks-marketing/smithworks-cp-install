import { slugify } from "@/lib/page-slug";

export type BlogPost = {
  title: string;
  meta: string;
  image: string;
  tags: string[];
  html: string;
};

const site = "The site";

const retiredTitles = [
  "A useful AI draft starts with the job",
  "Where AI belongs in a client project",
  "How to review an AI draft before it is published",
  "A brief the tool can follow",
  "What stays with a person",
  "One shared habit for a small team",
  "Keep the prompt with the work",
  "When a short summary is the right result",
  "Did the step actually save time",
  "A monthly look at the AI work",
];

export const RETIRED_BLOG_SLUGS = retiredTitles.map((title) => `blog/${slugify(title)}`);

export const BLOG_POSTS: BlogPost[] = [
  {
    title: "A Site Your Team Can Change Without Starting Over",
    meta: "The next edit should be a setting on the page, not a project that starts over. The theme keeps the look. The team changes the content.",
    image: "sw-portal-pages.jpg",
    tags: [site],
    html: `<p>You already know the site that only one person can touch. The headline is wrong, the photo belongs to a campaign that ended, and the person who built the page has moved on. Opening the project feels like starting over, so the wrong line stays on the page. A month later the same line is still there, because fixing it was never a small job.</p>
<p>I see that more often than I see a bad design. The design was usually fine. The handoff was a set of pages with no obvious place to change a sentence. A busy person will not learn a new tool for a headline. They will leave the line, or they will ask you to open a project.</p>
<p>This site treats a page as a stack of parts. The hero, the cards, the picture beside the writing, the form, and the list of articles each keep their own settings. You change the part that is wrong. You do not rebuild the page to fix a line. The person who owns the page next month should be able to do that without calling the person who built it.</p>
<h2>A page is a stack you can open</h2>
<p>A page here is not one block of layout you have to redraw. It is a short list of modules. The hero carries the first screen. Cards can sit under it. A picture can sit beside a paragraph. A form can close the page, and a listing can pull in articles that are already published. Each of those is a module with its own content, and you can turn one off without deleting the rest.</p>
<p>That split is the practical benefit. When the offer changes, you open the module that states the offer. When the photo is stale, you open the module that holds the photo. The person who owns the page does not need the whole template to make one honest correction. If they can find the sentence, they can change the sentence.</p>
<h2>The theme holds the look</h2>
<p>The risk with a site a team can edit is that the look falls apart. Someone pastes a button in a color the brand never used. Someone changes the type on a single page because the field was sitting there. You then spend the next month putting the site back together. The handoff was not a gift. It was a second job.</p>
<p>On this site the theme keeps the buttons, the fields, and the type. A module can set its own spacing, its width, and its height. It does not invent a new button style. The hero can be a set height, with the writing in the middle, when the first screen needs that room. Cards, the picture, and the form follow their content unless you choose otherwise. The person editing the words is not also editing the brand.</p>
<h2>Start from a page that is already filled in</h2>
<p>An empty module is a poor teacher. The person who inherits the site stares at blank fields and has to imagine what a finished page looks like. I would rather they start from a page that already says something true about the work, with a picture in place. The first task is then a change, not an invention.</p>
<p>The home page on this site is that kind of start. It opens with a hero, then cards for the work the site actually does, then a picture beside the writing, then a short list of articles, then a form. The hero can hold a tall first screen. The sections under it stay as tall as what you put in them. You can replace every sentence. You do not have to invent the structure on day one.</p>
<h2>Leave a clear job with the editor</h2>
<p>A stack of modules is only useful if the person who will edit them knows which ones are theirs. I would not hand over every setting on the first day. I would hand over the sentences, the pictures, and the form, and I would leave the theme alone.</p>
<p>The benefit of the site is wasted if the first week is a tour of every control. Name the parts that person is allowed to change before you call the handoff done. A short list is enough, and it should be specific to this page.</p>
<ul>
<li>The headline and the paragraph on the first screen.</li>
<li>The cards, including the picture on each card.</li>
<li>The form at the end of the page, and where a submission goes.</li>
</ul>
<p>Anything past that list can wait. Width, color, and the modules that are not on the page are not the first lesson. If the editor can update the list above without asking for help, the site is doing the job you handed it. If they cannot, the page is still too clever, and that cleverness belongs to you.</p>
<h2>Walk one page before you call it handed off</h2>
<p>Sit with the person who will own the site and open the home page. Ask them to change one headline and one picture, then to find the form. Do not explain the whole product while they do it. The point of the walk is to see where they stall. A stall on the headline means the module is hard to find. A stall on the picture means the file library is a second mystery, and the fix is to make that choice obvious, not to add another tour.</p>
<p>The pages are only one part of the handoff. I wrote about <a href="/blog/keep-the-pages-the-mail-and-the-staff-home-together">keeping the pages, the mail, and the staff home in one place</a>, and about <a href="/blog/decide-who-can-edit-and-which-mail-cannot-be-turned-off">who is allowed to edit and which mail still has to go out</a>. Those decisions are easier after you have watched one real edit. The question to leave with is simple. Can the person who will live with this site change a sentence next Tuesday without opening a project? If the answer is no, the site is not finished, no matter how complete the first screen looks.</p>`,
  },
  {
    title: "Keep the Pages, the Mail, and the Staff Home Together",
    meta: "A headline, a form reply, and a staff home should not live in three tools that have never seen each other.",
    image: "sw-portal-dashboards.jpg",
    tags: [site],
    html: `<p>You can usually count the logins. One for the website. One for the form notifications. One for the email tool. One for a dashboard somebody exported to a slide. None of them agree about the logo, the address, or which note arrived this week.</p>
<p>The team is usually organized. The work was split across tools that do not share a site. A headline lives in one place. A form reply lives in another. The person who needs both opens both, and then they copy. The copy is where the address goes stale and the logo drifts.</p>
<p>This site puts the public pages, the mail, and the staff home in the same install. You still have modules, and you still have settings. You stop keeping a second copy of the truth in a tool that has never seen the page. The benefit is one place, not another login with a nicer coat of paint.</p>
<h2>The staff home is a page of panels</h2>
<p>The people who run the site should not land in a settings menu. They should land on a home. On this site that home is a dashboard made of panels. A panel can be a notice, a list of links, or a chart. You set the width as a share of the row, and you set the height. When a notice list is longer than the height, the extra rows page. The chart stays inside the box instead of pushing the rest of the home down the screen.</p>
<p>That sounds like a layout detail. It is a management detail. A home that grows without a limit becomes a page nobody scrolls. A home with a height you chose stays recognizable from one week to the next. The person who opens it in a hurry can find the same panel in the same place. I would rather they spend the minute on the notice than on hunting for it.</p>
<h2>The mail already knows the site</h2>
<p>An email that goes out from a different tool has to be told, again, what the company is called and where it lives. Someone pastes the logo. Someone pastes an old address. The footer is a sentence they typed once and then forgot. The message can be right and still look like it came from a stranger.</p>
<p>The email modules on this site start from the site itself. The header starts with the logo. The footer starts with the site name, the address, the phone, the email, and an unsubscribe link. A sample message is already there, so you can see the stack before you write a real one. It uses the header, a heading, the writing, a picture, a button, and the footer. When the message is sent, the unsubscribe link is the reader's own link. You are not rebuilding the company's identity inside every note.</p>
<h2>A form needs somewhere to land</h2>
<p>A form on the page is not finished when the fields look right. Someone has to receive it, and the person who filled it in often needs a note that you got it. Those are two different messages. Mixing them is how a customer receives your internal alert, or how your team receives a thank-you that tells them nothing.</p>
<p>On this site a form can send a confirmation to the person who submitted it and a notification to the address you name. The fields stay on the page. The messages are emails you can edit, with the same header and footer as the rest of the mail. If you have not named the address that should hear about a new submission, the form is not ready to publish. The button is the easy part. The destination is the decision.</p>
<p>Before you publish the form, write down the path a submission takes. Three stops are enough. Each one should be a thing you can open on this site.</p>
<ul>
<li>The page the person fills in.</li>
<li>The confirmation that person receives.</li>
<li>The notification your team receives, and the address it uses.</li>
</ul>
<p>If any of those three lives in a different tool, you still have the split this site is meant to close. The fields can look finished and the work can still be scattered. Check the path once, on a real submission, before you treat the form as done.</p>
<h2>One library for the pictures</h2>
<p>Pictures are where a split system gets expensive. The hero on the website, the card, and the email each point at a file that lives somewhere else. You update one and the others stay old. A person who does not know which folder is current will upload another copy, and then you have four.</p>
<p>The file library is part of the site. A page module and an email module can both choose a picture from it. You are not pasting a web address you hope still works. When the photo should change, you point the modules at the file you mean. That is a small discipline, and it is the difference between one current photo and a set of leftovers.</p>
<h2>Count the logins before you add another tool</h2>
<p>Open the home page, then the staff home, then one email. Look at the logo, the name, and the address on each. They should be the same site, not three versions of a company that drifted apart. If the email still has a footer someone typed by hand, the mail is not finished. If the staff home is a menu of settings with no panels, the people who run the site still do not have a home.</p>
<p>I wrote about <a href="/blog/a-site-your-team-can-change-without-starting-over">the page as a stack your team can change</a>, and about <a href="/blog/decide-who-can-edit-and-which-mail-cannot-be-turned-off">who is allowed to edit and which mail cannot be turned off</a>. Those pieces sit beside this one. The question here is narrower. How many logins does a person need to change a headline, answer a form, and see whether a note went out? If the number is more than one, you already know the problem. Another tool will not fix a split you have not closed.</p>`,
  },
  {
    title: "Decide Who Can Edit, and Which Mail Cannot Be Turned Off",
    meta: "Name who can change a page, and name the mail the site must still send. Those two answers are the handoff.",
    image: "sw-portal-people.jpg",
    tags: [site],
    html: `<p>A site a team can edit is also a site a team can break. The same door that lets a person fix a headline lets them change a form, turn off a message, or publish a page they did not mean to publish. Access is not a later cleanup. It is part of the handoff.</p>
<p>I would rather name the doors on the first day than discover them after a mistake. Who can change a public page. Who can see the staff home. Which messages a person may refuse, and which messages the site must still send. Those are short questions. They are the ones that protect the site after you stop watching it.</p>
<p>This is the practical half of a site your team can run. The other half is the page itself. Here the question is narrower. Who is allowed to touch it, and what still has to go out when someone does not want another email.</p>
<h2>Editing is a role, not a shared password</h2>
<p>A shared login feels faster on the day you set the site up. It is slower on the day something goes wrong, because you cannot tell who changed the page. You also cannot take one person off the site without taking everyone off. A role is the ordinary way to avoid that. One person can edit pages. Another can see the staff home. A third can do both. You add a person, and you remove a person, without handing around a password.</p>
<p>Do not give the first editor every switch because they asked to update the site. Updating the site can mean a sentence, or it can mean the theme, the mail, and who else is allowed in. Those are different jobs. Name the job, then give the role that matches it. If you cannot say what the person is supposed to change, you are not ready to give them a login.</p>
<p>Before you hand over a login, write the job in one line and match it to a role. Three jobs cover most of a small team. Each one should be a role you can point at on this site.</p>
<ul>
<li>Change public pages, and leave the theme alone.</li>
<li>Open the staff home and read the notices and the charts.</li>
<li>Manage people, including who else can sign in.</li>
</ul>
<p>If your team is smaller than that list, one person can hold more than one job. The list is still worth writing, because it tells you what you handed over. A shared password cannot tell you that. A role can. Start there, and add a finer split only when a real person needs a narrower door.</p>
<h2>Some mail is not a preference</h2>
<p>A password reset is not a newsletter. If a person can turn it off, they can lock themselves out of the site and then wonder why the message never came. The same is true of any mail the site needs in order to work. That mail stays on. The person can see that it stays on, so the choice is not a mystery hiding in a settings page they will never find.</p>
<p>The other mail is a preference. A person can turn off the messages they are allowed to refuse. When you add a new kind of mail, people start opted in, and they can leave the ones that are optional. The required ones stay listed so the difference is visible. Do not hide a required message inside a category someone thinks they switched off. If the site must send it, say so on the list.</p>
<h2>The unsubscribe link has to be theirs</h2>
<p>A footer that says unsubscribe and then goes nowhere is worse than no footer. The reader did what you asked and learned that the request was decoration. On this site the email footer starts with the site name, the address, the phone, the email, and an unsubscribe link. When the message is sent, that link is the reader's own link, not a sample you left in the draft.</p>
<p>Unsubscribing is how a person refuses the mail they are allowed to refuse. It is not how they turn off a password reset. Keep those two ideas apart in the way you explain the site. The footer is for the messages that are a choice. The required list is for the messages that are not. A reader who can find both will trust the next message more than a reader who had to hunt for a way out.</p>
<h2>Keep a record you can open later</h2>
<p>When someone asks what went out, you should not have to reconstruct it from a sent folder and a guess. Each email the site sends can be read as one row. That row is the message, and the people who received it. A form notification is one row. A note you wrote to a list is another. A login message is another. You are looking at the message, not at a pile of individual sends with no name.</p>
<p>There is a second record, and it is not the same thing. The action log under analytics is what people with access did in the admin. It records the changes, not the marketing results. Use the email row when the question is about a message. Use the action log when the question is about who changed a page or a setting. Mixing those two questions is how a meeting argues about the wrong screen.</p>
<h2>Name two people before you turn the site over</h2>
<p>Write two names on a note before you call the handoff done. The first is the person who can change a public page. The second is every person with a login, because a password reset is not optional and still has to reach them. If you cannot write the first name, you have not decided who edits. If you are tempted to turn the second message off, leave it on and explain why it stays.</p>
<p>I wrote about <a href="/blog/a-site-your-team-can-change-without-starting-over">the page as a stack your team can change</a>, and about <a href="/blog/keep-the-pages-the-mail-and-the-staff-home-together">keeping the pages, the mail, and the staff home together</a>. Read those if the editing question is settled and the scattered-tools question is not. Then come back to the two names. A site your team can run is only a benefit when you can say who runs it, and when the mail the site needs still goes out after someone opts out of everything they are allowed to refuse. If either answer is fuzzy, do not turn the site over yet. Finish the list. The pages can wait an afternoon. A locked-out user cannot.</p>`,
  },
];
