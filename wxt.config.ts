import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: '真话眼镜',
    short_name: '真话眼镜',
    description: '把诱导式网页文案翻译成准确、对称、可理解的人话。',
    permissions: ['storage'],
    action: {
      default_title: '真话眼镜',
    },
  },
});
