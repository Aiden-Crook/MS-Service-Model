import { contentApi } from "@/lib/api";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarkdownRenderer } from "@/components/resources/MarkdownRenderer";

export const revalidate = 3600;

export default async function KnowledgeBaseArticlePage({ params }: { params: { slug: string } }) {
  let article = null;
  try {
    const articles = await contentApi.getBySection('knowledge-base');
    article = articles.find(a => a.slug === params.slug && a.published);
  } catch (error) {
    console.error('Failed to fetch article:', error);
  }

  if (!article) {
    notFound();
  }

  return (
    <div className="container mx-auto py-10 max-w-4xl">
      <div className="mb-6">
        <Link href="/resources/knowledge-base">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Knowledge Base
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader className="pb-4 border-b mb-6">
          <CardTitle className="text-3xl font-bold">{article.title}</CardTitle>
          {article.excerpt && (
            <p className="text-lg text-muted-foreground mt-2">{article.excerpt}</p>
          )}
        </CardHeader>
        <CardContent className="prose prose-slate max-w-none dark:prose-invert">
          <MarkdownRenderer content={article.content || ''} />
        </CardContent>
      </Card>
    </div>
  );
}
