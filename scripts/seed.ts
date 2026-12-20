import postgres from 'postgres';
import bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from .env or .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('❌ Error: DATABASE_URL environment variable is not defined.');
  process.exit(1);
}

const sql = postgres(databaseUrl);

async function main() {
  console.log('🌱 Starting database seed...');

  try {
    const isProd = process.env.NODE_ENV === 'production';
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminUsername = process.env.ADMIN_USERNAME;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminUsername || !adminPassword) {
      if (isProd) {
        console.error('❌ Error: In production, ADMIN_EMAIL, ADMIN_USERNAME, and ADMIN_PASSWORD environment variables must be defined to create an admin.');
        process.exit(1);
      } else {
        console.warn('⚠️ Warning: Skipping admin creation. ADMIN_EMAIL, ADMIN_USERNAME, or ADMIN_PASSWORD is not set in env.');
        console.log('🎉 Seeding completed (skipped admin creation).');
        process.exit(0);
      }
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(adminPassword, salt);

    // Check if admin already exists
    const [existingAdmin] = await sql`
      SELECT id FROM authors WHERE username = ${adminUsername} OR email = ${adminEmail}
    `;

    let adminId: string;

    if (!existingAdmin) {
      console.log(`👤 Creating admin user: ${adminUsername} (${adminEmail})`);
      const [newAdmin] = await sql`
        INSERT INTO authors (name, username, email, role, password_hash)
        VALUES (${adminUsername}, ${adminUsername}, ${adminEmail}, 'admin', ${passwordHash})
        RETURNING id
      `;
      adminId = newAdmin.id;
      console.log('✅ Admin user created successfully.');
    } else {
      adminId = existingAdmin.id;
      console.log('ℹ️ Admin user already exists. Skipping user creation.');
    }

    // Create original sample articles assigned to this admin
    console.log('📝 Seeding sample articles...');

    const articlesData = [
      {
        title: 'დიზაინის მინიმალიზმი ციფრულ ეპოქაში',
        slug: 'design-minimalism-digital-era',
        excerpt: 'თანამედროვე ინტერნეტში მინიმალიზმი აღარ არის მხოლოდ ესთეტიკური არჩევანი. ეს არის ყურადღების გადარჩენის საშუალება ხმაურიან სამყაროში.',
        body: `მინიმალიზმი ციფრულ დიზაინში არ ნიშნავს სიცარიელეს. ეს ნიშნავს იმას, რომ თითოეულ ელემენტს აქვს თავისი კონკრეტული დანიშნულება. როდესაც მომხმარებელი შემოდის საიტზე, მისი ყურადღება შეზღუდული რესურსია. თუ ჩვენ მას გადავტვირთავთ რეკლამებით, ზედმეტი ნავიგაციითა და მოციმციმე ფერებით, ის დაკარგავს კავშირს მთავარ სათქმელთან.

მინიმალისტური დიზაინი პატივს სცემს მკითხველის დროს. ის აშორებს ყველა ხელისშემშლელ ფაქტორს და ყურადღების ცენტრში აყენებს ტექსტს — შინაარსს, რომელიც რეალურ ღირებულებას ატარებს. სწორედ ამიტომ, tlaab.com-ის ესთეტიკა არის მაქსიმალურად მშვიდი, სუფთა და ტექსტზე ორიენტირებული. აქ არ არის კომენტარები, ლაიქები ან სოციალური ქსელების ხმაური. მხოლოდ თქვენ და ავტორის აზრები.`,
        image_url: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=1200&auto=format&fit=crop',
        video_url: null,
        video_provider: null,
        status: 'published',
        seo_title: 'ციფრული მინიმალიზმი და ყურადღების ეკონომიკა',
        seo_description: 'როგორ ეხმარება მინიმალისტური დიზაინი მკითხველს კონცენტრაციაში და რატომ არის ტექსტი მთავარი.',
        og_image_url: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=1200&auto=format&fit=crop',
        published_at: new Date(Date.now() - 3600000 * 24 * 2) // 2 days ago
      },
      {
        title: 'რატომ ვწერთ? ფიქრები კითხვისა და აზროვნების კავშირზე',
        slug: 'why-do-we-write-thoughts',
        excerpt: 'წერის პროცესი არ არის მხოლოდ ინფორმაციის გადაცემა. ეს არის საკუთარი ფიქრების სტრუქტურირებისა და გაგების საუკეთესო გზა.',
        body: `წერისას ჩვენ ვახდენთ იდეების მატერიალიზაციას. სანამ აზრი თავში ტრიალებს, ის ხშირად ბუნდოვანი და დაუსრულებელია. როგორც კი მას ფურცელზე ან ეკრანზე გადავიტანთ, ვხედავთ მის სისუსტეებსა და სიძლიერეებს.

კითხვა კი ამ იდეებთან დიალოგში შესვლის საშუალებაა. ვერტიკალური კითხვის გამოცდილება (Feed-ის სტილში) გვაძლევს საშუალებას, სწრაფად, მაგრამ სრულფასოვნად გავეცნოთ მოკლე ესეებს და ჩავუღრმავდეთ მათ. ეს არ არის სოციალური მედიის „სქროლვა“, სადაც ყოველი მეორე პოსტი ნეგატივს ან რეკლამას ატარებს. ეს არის მშვიდი გარემო კითხვისთვის.`,
        image_url: null,
        video_url: 'https://www.youtube.com/watch?v=lPH357_t5z0',
        video_provider: 'youtube',
        status: 'published',
        seo_title: 'აზროვნება და წერა: როგორ ვაყალიბებთ იდეებს',
        seo_description: 'წერის როლი იდეების ჩამოყალიბებაში და სუფთა კითხვის გარემოს მნიშვნელობა.',
        og_image_url: null,
        published_at: new Date(Date.now() - 3600000 * 24 * 1) // 1 day ago
      },
      {
        title: 'ხელოვნური ინტელექტი და მომავლის ლიტერატურა',
        slug: 'ai-and-future-literature',
        excerpt: 'შეუძლია თუ არა ალგორითმს შექმნას ისეთივე ღრმა ემოციური კავშირი მკითხველთან, როგორსაც ადამიანი მწერალი ქმნის?',
        body: `დღეს დიდი ენობრივი მოდელები წერენ ლექსებს, მოთხრობებსა და სტატიებს. ერთი შეხედვით, მათი ტექსტები გამართული და ლოგიკურია. თუმცა, აკლიათ თუ არა მათ რეალური გამოცდილება?

მწერლობა ყოველთვის იყო საკუთარი ტკივილის, სიხარულისა და გამოცდილების გაზიარება. ხელოვნურ ინტელექტს არ აქვს სხეული, ის არ გრძნობს შიშს ან სიყვარულს. ის მხოლოდ აანალიზებს იმ შაბლონებს, რომლებიც ადამიანებმა დატოვეს ინტერნეტში. მიუხედავად ამისა, AI-ს შეუძლია გახდეს შესანიშნავი კომპანიონი ავტორისთვის, რომელიც ეხმარება იდეების გენერირებასა და რედაქტირებაში. მომავლის ლიტერატურა სავარაუდოდ იქნება ადამიანის ემოციურობისა და ალგორითმული სიზუსტის სინთეზი.`,
        image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1200&auto=format&fit=crop',
        video_url: null,
        video_provider: null,
        status: 'published',
        seo_title: 'ხელოვნური ინტელექტი მწერლობაში',
        seo_description: 'ალგორითმული ტექსტები და ადამიანური ემოციის საზღვრები.',
        og_image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1200&auto=format&fit=crop',
        published_at: new Date(Date.now() - 3600000 * 4) // 4 hours ago
      }
    ];

    for (const article of articlesData) {
      const [existing] = await sql`
        SELECT id FROM articles WHERE slug = ${article.slug}
      `;

      if (!existing) {
        await sql`
          INSERT INTO articles (
            title, slug, excerpt, body, image_url, video_url, video_provider,
            status, author_id, seo_title, seo_description, og_image_url, published_at
          ) VALUES (
            ${article.title}, ${article.slug}, ${article.excerpt}, ${article.body},
            ${article.image_url}, ${article.video_url}, ${article.video_provider},
            ${article.status}, ${adminId}, ${article.seo_title}, ${article.seo_description},
            ${article.og_image_url}, ${article.published_at}
          )
        `;
        console.log(`✅ Seeded article: "${article.title}"`);
      } else {
        console.log(`ℹ️ Article "${article.title}" already exists. Skipping.`);
      }
    }

    console.log('🎉 Seeding successfully completed!');
  } catch (error) {
    console.error('❌ Error during seeding:', error);
  } finally {
    await sql.end();
  }
}

main();
