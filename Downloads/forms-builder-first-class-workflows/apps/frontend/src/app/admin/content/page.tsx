'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Edit, Trash2, Eye, EyeOff, Filter, Image as ImageIcon, X, GripVertical } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { Content, Image } from '@/types/content';
import { contentApi, imageApi, BACKEND_URL } from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';

interface CreateContentInput {
  title: string;
  slug: string;
  content?: string;
  excerpt?: string;
  section: string;
  order?: number;
  published?: boolean;
}

interface ContentFormData {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  section: string;
  order: number;
  published: boolean;
}

export default function ContentManagement() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const router = useRouter();
  const [contents, setContents] = useState<Content[]>([]);

  const sections = [
    { value: 'hero', label: t('section') + ': Hero' },
    { value: 'about', label: t('section') + ': About' },
    { value: 'services', label: t('section') + ': Services' },
    { value: 'contact', label: t('section') + ': Contact' },
    { value: 'knowledge-base', label: t('section') + ': Knowledge Base' },
  ];
  const [loading, setLoading] = useState(true);
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingContent, setEditingContent] = useState<Content | null>(null);
  const [formData, setFormData] = useState<ContentFormData>({
    title: '',
    slug: '',
    content: '',
    excerpt: '',
    section: 'hero',
    order: 0,
    published: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [availableImages, setAvailableImages] = useState<Image[]>([]);
  const [showImageModal, setShowImageModal] = useState(false);
  const [attachedImages, setAttachedImages] = useState<Image[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.push('/login');
      } else if (user) {
        const isAdmin = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'org_owner';
        if (!isAdmin) {
          router.push('/admin/submissions');
        }
      }
    }
  }, [user, isAuthenticated, isLoading, router]);

  useEffect(() => {
    const tenantId = localStorage.getItem('currentTenantId');
    if (isAuthenticated && tenantId) {
      fetchContents();
    }
  }, [isAuthenticated]);

  const fetchContents = async () => {
    try {
      setLoading(true);
      const data = await contentApi.getAll();
      setContents(data);
    } catch (error) {
      console.error('Failed to fetch contents:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredContents = selectedSection === 'all'
    ? contents
    : contents.filter(content => content.section === selectedSection);

  const resetForm = () => {
    setFormData({
      title: '',
      slug: '',
      content: '',
      excerpt: '',
      section: 'hero',
      order: 0,
      published: false,
    });
    setEditingContent(null);
    setAttachedImages([]);
    setShowForm(false);
  };

  const handleEdit = (content: Content) => {
    setFormData({
      title: content.title,
      slug: content.slug,
      content: content.content || '',
      excerpt: content.excerpt || '',
      section: content.section,
      order: content.order,
      published: content.published,
    });
    setEditingContent(content);
    setAttachedImages(content.images?.map(ci => ci.image) || []);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (editingContent) {
        // Update existing content
        await contentApi.update(editingContent.id, formData);
      } else {
        // Create new content
        await contentApi.create(formData);
      }

      await fetchContents();
      resetForm();
    } catch (error) {
      console.error('Failed to save content:', error);
      toast({
        title: t('error') || "Error",
        description: t('save_content_error'),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('delete_content_confirm'))) return;

    try {
      await contentApi.delete(id);
      await fetchContents();
    } catch (error) {
      console.error('Failed to delete content:', error);
      toast({
        title: t('error') || "Error",
        description: t('delete_content_error'),
        variant: "destructive",
      });
    }
  };

  const fetchAvailableImages = async () => {
    try {
      setLoadingImages(true);
      const images = await imageApi.getAll();
      setAvailableImages(images);
    } catch (error) {
      console.error('Failed to fetch images:', error);
    } finally {
      setLoadingImages(false);
    }
  };

  const openImageModal = () => {
    fetchAvailableImages();
    setShowImageModal(true);
  };

  const attachImage = async (image: Image) => {
    if (!editingContent) return;

    try {
      const maxOrder = attachedImages.length > 0
        ? Math.max(...attachedImages.map(img => {
            const attachedImg = editingContent.images?.find(ci => ci.image.id === img.id);
            return attachedImg ? attachedImg.order : 0;
          }))
        : 0;

      await contentApi.attachImage(editingContent.id, image.id, maxOrder + 1);
      setAttachedImages(prev => [...prev, image]);

      // Refresh content to get updated images
      await fetchContents();
    } catch (error: any) {
      console.error('Failed to attach image:', error);
      toast({
        title: t('error') || "Error",
        description: error.message || t('attach_image_error'),
        variant: "destructive",
      });
    }
  };

  const detachImage = async (imageId: string) => {
    if (!editingContent) return;

    try {
      await contentApi.detachImage(editingContent.id, imageId);
      setAttachedImages(prev => prev.filter(img => img.id !== imageId));

      // Refresh content to get updated images
      await fetchContents();
    } catch (error: any) {
      console.error('Failed to detach image:', error);
      toast({
        title: t('error') || "Error",
        description: error.message || t('detach_image_error'),
        variant: "destructive",
      });
    }
  };

  const updateImageOrder = async (imageId: string, newOrder: number) => {
    if (!editingContent) return;

    try {
      await contentApi.updateImageOrder(editingContent.id, imageId, newOrder);
      // Refresh content to get updated order
      await fetchContents();
    } catch (error: any) {
      console.error('Failed to update image order:', error);
      toast({
        title: t('error') || "Error",
        description: error.message || t('update_image_order_error'),
        variant: "destructive",
      });
    }
  };

  const togglePublished = async (content: Content) => {
    try {
      await contentApi.update(content.id, {
        published: !content.published,
      });
      await fetchContents();
    } catch (error) {
      console.error('Failed to toggle published status:', error);
      toast({
        title: t('error') || "Error",
        description: t('update_content_status_error'),
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-2xl font-bold text-gray-900">{t('content_management')}</h1>
            <button
              onClick={() => router.push('/admin')}
              className="text-gray-600 hover:text-gray-900 px-4 py-2 rounded-md text-sm font-medium"
            >
              ← {t('back_to_dashboard')}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* Controls */}
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Filter className="h-5 w-5 text-gray-400" />
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="all">{t('all_sections')}</option>
                  {sections.map(section => (
                    <option key={section.value} value={section.value}>
                      {section.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={() => setShowForm(!showForm)}
              className="flex items-center space-x-2 bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 text-sm font-medium"
            >
              <Plus className="h-4 w-4" />
              <span>{t('add_content')}</span>
            </button>
          </div>

          {/* Content Form */}
          {showForm && (
            <div className="bg-white p-6 rounded-lg shadow-sm border mb-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {editingContent ? t('edit_content') : t('add_new_content')}
                </h3>
                <button
                  onClick={resetForm}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t('title')} *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder={t('title')}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t('slug')} *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.slug}
                      onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="url-friendly-slug"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t('section')} *
                  </label>
                  <select
                    value={formData.section}
                    onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    {sections.map(section => (
                      <option key={section.value} value={section.value}>
                        {section.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t('order')}
                    </label>
                    <input
                      type="number"
                      value={formData.order}
                      onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="0"
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="published"
                      checked={formData.published}
                      onChange={(e) => setFormData({ ...formData, published: e.target.checked })}
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                    <label htmlFor="published" className="text-sm font-medium text-gray-700">
                      {t('published')}
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t('excerpt')}
                  </label>
                  <input
                    type="text"
                    value={formData.excerpt}
                    onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="Brief description..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t('content')}
                  </label>
                  <textarea
                    rows={6}
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                    placeholder="Full content here..."
                  />
                </div>

                {/* Attached Images */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="text-sm font-medium text-gray-900">
                      {t('attached_images')} ({attachedImages.length})
                    </h4>
                    <button
                      type="button"
                      onClick={openImageModal}
                      className="text-sm bg-blue-600 text-white px-3 py-1 rounded-md hover:bg-blue-700 flex items-center space-x-1"
                    >
                      <ImageIcon className="h-4 w-4" />
                      <span>{t('add_images')}</span>
                    </button>
                  </div>

                  {attachedImages.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-3 border border-gray-200 rounded-md bg-gray-50">
                      {attachedImages.map((image, index) => (
                        <div key={image.id} className="relative group">
                          <img
                            src={`${BACKEND_URL}${image.url}`}
                            alt={image.alt || image.originalName}
                            className="w-full h-20 object-cover rounded border"
                          />
                          <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all rounded flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => detachImage(image.id)}
                              className="opacity-0 group-hover:opacity-100 bg-red-600 text-white p-1 rounded-full hover:bg-red-700 transition-all"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="absolute top-1 left-1 bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded">
                            #{index + 1}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-md">
                      <ImageIcon className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-500">{t('no_images_attached')}</p>
                      <button
                        type="button"
                        onClick={openImageModal}
                        className="text-blue-600 hover:text-blue-700 text-sm font-medium mt-1"
                      >
                        {t('add_images')} →
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? t('saving') : (editingContent ? t('update') : t('create'))}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Content List */}
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
              <p className="text-gray-500 mt-4">{t('loading_content')}</p>
            </div>
          ) : filteredContents.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg shadow-sm border">
              <p className="text-gray-500">{t('no_content_found')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredContents.map((content) => (
                <div key={content.id} className="bg-white p-6 rounded-lg shadow-sm border">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {content.title}
                        </h3>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          content.published
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {content.published ? t('published') : t('draft')}
                        </span>
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {sections.find(s => s.value === content.section)?.label}
                        </span>
                      </div>

                      <p className="text-gray-600 text-sm mb-2">
                        /{content.slug} • {t('order')}: {content.order}
                      </p>

                  {content.excerpt && (
                    <p className="text-gray-700 mb-3">{content.excerpt}</p>
                  )}

                  {content.content && (
                    <p className="text-gray-600 text-sm line-clamp-2">
                      {content.content.substring(0, 150)}...
                    </p>
                  )}

                  {content.images && content.images.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs text-gray-500 mb-2">{t('attached_images')}:</p>
                      <div className="flex space-x-2">
                        {content.images.slice(0, 3).map((contentImage, idx) => (
                          <img
                            key={idx}
                            src={`${BACKEND_URL}${contentImage.image.url}`}
                            alt={contentImage.image.alt || 'Content image'}
                            className="w-12 h-12 object-cover rounded border"
                          />
                        ))}
                        {content.images.length > 3 && (
                          <div className="w-12 h-12 bg-gray-100 rounded border flex items-center justify-center">
                            <span className="text-xs text-gray-500">+{content.images.length - 3}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                    </div>

                    <div className="flex items-center space-x-2 ml-4">
                      <button
                        onClick={() => togglePublished(content)}
                        className={`p-2 rounded-md ${
                          content.published
                            ? 'text-green-600 hover:bg-green-50'
                            : 'text-yellow-600 hover:bg-yellow-50'
                        }`}
                        title={content.published ? t('unpublish_form') : t('publish_form')}
                      >
                        {content.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>

                      <button
                        onClick={() => handleEdit(content)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-md"
                        title={t('edit_content')}
                      >
                        <Edit className="h-4 w-4" />
                      </button>

                      <button
                        onClick={() => handleDelete(content.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-md"
                        title={t('delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Image Selection Modal */}
      {showImageModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[80vh] overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b">
              <h3 className="text-lg font-semibold text-gray-900">
                {t('select_images_to_attach')}
              </h3>
              <button
                onClick={() => setShowImageModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-96">
              {loadingImages ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                  <p className="text-gray-500 mt-2">{t('loading_images')}</p>
                </div>
              ) : availableImages.length === 0 ? (
                <div className="text-center py-8">
                  <ImageIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">{t('no_images_uploaded')}</p>
                  <p className="text-sm text-gray-400">{t('go_to_image_management')}</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {availableImages.map((image) => {
                    const isAttached = attachedImages.some(attached => attached.id === image.id);

                    return (
                      <div key={image.id} className="relative group border rounded-lg overflow-hidden">
                        <img
                          src={`${BACKEND_URL}${image.url}`}
                          alt={image.alt || image.originalName}
                          className="w-full h-24 object-cover"
                        />

                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all flex items-center justify-center">
                          {isAttached ? (
                            <button
                              onClick={() => detachImage(image.id)}
                              className="bg-red-600 text-white px-3 py-1 rounded-md text-sm font-medium hover:bg-red-700"
                            >
                              {t('remove')}
                            </button>
                          ) : (
                            <button
                              onClick={() => attachImage(image)}
                              className="bg-blue-600 text-white px-3 py-1 rounded-md text-sm font-medium hover:bg-blue-700"
                            >
                              {t('attach')}
                            </button>
                          )}
                        </div>

                        {isAttached && (
                          <div className="absolute top-1 right-1 bg-green-600 text-white text-xs px-2 py-1 rounded">
                            ✓ {t('attached')}
                          </div>
                        )}

                        <div className="p-2 bg-white">
                          <p className="text-xs text-gray-600 truncate" title={image.originalName}>
                            {image.originalName}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-3 p-6 border-t bg-gray-50">
              <button
                onClick={() => setShowImageModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                {t('done')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
