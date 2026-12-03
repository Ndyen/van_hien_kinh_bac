// V1.0: bài giới thiệu mẫu do ban biên tập rà soát trước khi xuất bản nghiên cứu.
// Không trộn tư liệu Đại Trạch ơi; mọi nội dung lịch sử phải kiểm chứng độc lập.
export const CATEGORIES = [
  {id:'lich-su',name:'Lịch sử',description:'Khảo cứu dòng chảy lịch sử của miền Kinh Bắc.',icon:'◈'},
  {id:'di-san',name:'Di sản',description:'Đình, chùa, di tích và ký ức cộng đồng.',icon:'⌂'},
  {id:'lang-que',name:'Làng quê',description:'Những câu chuyện từ mỗi làng quê Kinh Bắc.',icon:'❖'},
  {id:'nghe-thuat',name:'Nghệ thuật',description:'Quan họ, tranh dân gian và các hình thức sáng tạo.',icon:'♫'},
  {id:'thu-vien',name:'Thư viện',description:'Không gian tìm hiểu sách và tư liệu văn hóa.',icon:'▤'}
];
export const ARTICLES = [
  {slug:'ve-mien-kinh-bac', category:'lich-su', title:'Về miền văn hiến Kinh Bắc', excerpt:'Một lối vào để tìm hiểu các lớp lịch sử, địa danh và đời sống văn hóa vùng Kinh Bắc.', description:'Bài dẫn nhập dự án; nội dung mang tính giới thiệu, chưa phải công trình khảo cứu lịch sử.', body:[
    'Kinh Bắc là tên gọi gợi nhớ một không gian văn hóa lịch sử gắn với các làng quê ở vùng bắc sông Hồng. Ranh giới hành chính đã thay đổi qua nhiều thời kỳ, vì vậy việc xác định phạm vi Kinh Bắc trong từng bài viết phải gắn với mốc thời gian và tài liệu được sử dụng.',
    'Văn hiến Kinh Bắc được xây dựng để sắp xếp tư liệu theo địa danh, chủ đề và nguồn gốc. Chúng tôi ưu tiên văn bản gốc, hồ sơ di tích, nghiên cứu đã công bố và những ghi chép điền dã có thể đối chiếu.',
    'Truyền tích, ký ức cộng đồng và tư liệu lịch sử sẽ được giới thiệu theo đúng tính chất của từng loại nguồn. Bài viết này là lời giới thiệu dự án, không dùng làm căn cứ xác nhận niên đại hay sự kiện cụ thể.'
  ],references:[],status:'gioi-thieu'},
  {slug:'lang-que-va-ky-uc-cong-dong', category:'lang-que', title:'Làng quê và ký ức cộng đồng', excerpt:'Mỗi ngôi làng là một không gian sống với đình, chùa, chợ, lễ hội và ký ức gia đình.',description:'Giới thiệu phương pháp sưu tầm và lưu giữ tư liệu làng quê.',body:[
    'Ký ức làng quê được lưu truyền qua câu chuyện của người cao tuổi, ảnh gia đình, văn bản lưu giữ tại di tích và sinh hoạt cộng đồng. Khi đưa các tư liệu ấy lên mạng, điều cần giữ lại không chỉ là nội dung câu chuyện mà còn là người cung cấp, thời điểm ghi nhận và mức độ kiểm chứng.',
    'Dự án khuyến khích người dân giới thiệu tư liệu gốc và cho phép ban biên tập liên hệ xác minh. Đối với ảnh cũ, cần ghi rõ xuất xứ, tác giả hoặc chủ sở hữu và quyền công bố trước khi đăng tải.',
    'Mỗi hồ sơ làng sẽ từng bước được bổ sung địa danh truyền thống, địa danh hành chính theo thời kỳ, di tích, lễ hội, nhân vật và danh mục nguồn tham khảo.'
  ],references:[],status:'gioi-thieu'},
  {slug:'nghe-thuat-dan-gian-kinh-bac', category:'nghe-thuat',title:'Nghệ thuật dân gian trong đời sống Kinh Bắc',excerpt:'Tiếp cận Quan họ, tranh dân gian và nghệ thuật làng nghề qua tư liệu có nguồn.',description:'Giới thiệu hướng nghiên cứu nghệ thuật dân gian của dự án.',body:[
    'Di sản nghệ thuật vùng Kinh Bắc có nhiều hình thức biểu đạt, từ lời ca, sinh hoạt lễ hội đến tranh dân gian và nghề thủ công. Mỗi hình thức cần được tìm hiểu trong không gian thực hành và lịch sử truyền nối của cộng đồng.',
    'Bài nghiên cứu sẽ phân biệt tư liệu ghi âm, hình ảnh tư liệu, lời kể của nghệ nhân và phần tái hiện bằng công nghệ. Những hình ảnh sáng tạo mới, kể cả ảnh tạo bằng AI, phải được ghi nhãn rõ ràng.',
    'Chuyên mục này hiện ở giai đoạn xây dựng bộ sưu tập và danh mục tư liệu. Nội dung giới thiệu chưa đại diện cho một khảo cứu đầy đủ.'
  ],references:[],status:'gioi-thieu'},
  {slug:'thu-vien-tu-lieu-mo', category:'thu-vien',title:'Thư viện tư liệu mở',excerpt:'Một không gian đọc và giới thiệu tài liệu liên quan đến lịch sử, văn hóa và nghệ thuật.',description:'Quy ước thu thập, mô tả và công bố tài liệu.',body:[
    'Thư viện số hướng tới việc giới thiệu sách, bài nghiên cứu, hồ sơ tư liệu và ảnh hiện vật có nguồn gốc rõ ràng. Dự án chỉ đăng toàn văn hoặc tệp PDF khi xác định được quyền sử dụng phù hợp.',
    'Mỗi tài liệu cần có tên tác giả, nhan đề, năm công bố, đơn vị lưu giữ hoặc địa chỉ truy cập gốc nếu có. Những thông tin chưa xác minh phải được đánh dấu chờ bổ sung.',
    'Thư viện Đại Trạch có thể được giới thiệu như một không gian cộng đồng trong hệ sinh thái; dữ liệu tài khoản và bản thảo của các website vẫn độc lập.'
  ],references:[],status:'gioi-thieu'}
];
export const bySlug = (slug) => ARTICLES.find(a=>a.slug===slug);
export const categoryName=(id)=>CATEGORIES.find(c=>c.id===id)?.name||'Văn hóa Kinh Bắc';
