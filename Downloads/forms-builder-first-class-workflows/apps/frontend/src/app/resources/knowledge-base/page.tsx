import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { contentApi } from "@/lib/api";
import Link from "next/link";
import { BookOpen } from "lucide-react";

export const dynamic = 'force-dynamic';

export default async function KnowledgeBasePage() {
  let articles: any[] = [];
  try {
    articles = await contentApi.getBySection('knowledge-base');
  } catch (error) {
    console.error('Failed to fetch knowledge base articles:', error);
  }

  return (
    <div className="container mx-auto py-10">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Knowledge Base</h1>
          <p className="text-muted-foreground mt-2">
            Guides, tutorials, and documentation for BD-S Forms.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <Link key={article.id} href={`/resources/knowledge-base/${article.slug}`}>
              <Card className="h-full hover:bg-slate-50 transition-colors cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-primary" />
                    {article.title}
                  </CardTitle>
                  <CardDescription>{new Date(article.createdAt).toLocaleDateString()}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600 line-clamp-3">
                    {article.excerpt || 'No description available.'}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}

          {articles.length === 0 && (
            <div className="col-span-full text-center py-12 text-gray-500">
              No articles found in the knowledge base.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
