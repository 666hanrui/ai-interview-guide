package interview.guide.modules.interview.model;

/**
 * 面试方向枚举
 */
public enum InterviewDirection {
    BACKEND("后端开发", new String[]{"项目经历", "Java基础", "数据库", "缓存", "框架", "并发编程"}),
    FRONTEND("前端开发", new String[]{"项目经历", "JavaScript", "CSS", "框架", "性能优化", "工程化"}),
    TESTING("测试方向", new String[]{"项目经历", "测试理论", "自动化测试", "性能测试", "测试工具", "质量管理"}),
    DEVOPS("运维方向", new String[]{"项目经历", "Linux", "容器技术", "CI/CD", "监控告警", "云服务"}),
    AI("人工智能", new String[]{"项目经历", "机器学习", "深度学习", "NLP", "CV", "模型部署"}),
    DATA("数据方向", new String[]{"项目经历", "SQL", "数据仓库", "ETL", "大数据", "数据分析"}),
    MOBILE("移动端开发", new String[]{"项目经历", "平台特性", "UI开发", "性能优化", "跨平台", "发布上架"});

    private final String displayName;
    private final String[] categories;

    InterviewDirection(String displayName, String[] categories) {
        this.displayName = displayName;
        this.categories = categories;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String[] getCategories() {
        return categories;
    }
}
