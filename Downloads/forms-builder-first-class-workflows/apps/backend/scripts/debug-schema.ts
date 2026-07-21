
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const form = await prisma.form.findFirst({
        where: { title: 'eWCF - Workload Concern' },
        orderBy: { createdAt: 'desc' }
    });

    if (!form) {
        console.log('Form not found');
        return;
    }

    const schema = form.schema as any;
    console.log(`Found Form: ${form.title}`);
    console.log(`Pages Count: ${schema.pages?.length}`);
    if (schema.pages?.length > 0) {
        console.log(`Page 1 Title: ${schema.pages[0].title}`);
        console.log(`Page 1 Hidden: ${schema.pages[0].hidden}`);
        if (schema.pages[0].sections) {
            console.log(`Page 1 Sections: ${schema.pages[0].sections.length}`);
            if (schema.pages[0].sections[0].columns) {
                 console.log(`Page 1 Col 1 Fields: ${schema.pages[0].sections[0].columns[0].fields?.length}`);
            }
        } else {
            console.log(`Page 1 Sections: UNDEFINED (Old Schema?)`);
            console.log(`Page 1 Fields (Direct): ${schema.pages[0].fields?.length}`);
        }
        
        if (schema.pages.length > 1) {
             console.log(`Page 2 Title: ${schema.pages[1].title}`);
             if (schema.pages[1].sections) {
                console.log(`Page 2 Sections: ${schema.pages[1].sections.length}`);
                console.log(`Page 2 Col 1 Fields: ${schema.pages[1].sections[0].columns[0].fields?.length}`);
             }
        }
    }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
