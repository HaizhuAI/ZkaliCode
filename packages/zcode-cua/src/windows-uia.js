// Windows PowerShell 5.1 使用 .NET Framework C# 编译器。源码随 node_repl 的 ESM 一起交付。
export const source = String.raw`
using System;
using System.Text;
using System.IO;
using System.Collections.Generic;
using System.Diagnostics;
using System.Threading;
using System.Drawing;
using System.Drawing.Imaging;
using System.Windows.Automation;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using Map = System.Collections.Generic.Dictionary<string,object>;
using Element = System.Windows.Automation.AutomationElement;

public static class ZkaliWindow {
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int cmd);
  delegate bool Visit(IntPtr h, IntPtr param);
  [DllImport("user32.dll")] static extern bool EnumWindows(Visit fn,IntPtr arg);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder text,int max);
  [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h,IntPtr dc,uint flags);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out Bounds bounds);
  struct Bounds {public int L,T,R,B;}
  sealed class Choice {
    public IntPtr Handle;
    public int Pid;
    public string Name;
    public long Started;
    public override string ToString(){return Name+"  ·  "+Title(Handle);}
  }
  sealed class Node {
    public Element El;
    public string Id, Role, Name, Label;
    public System.Windows.Rect Rect;
    public List<string> Actions=new List<string>();
  }
  static string Title(IntPtr h){
    StringBuilder b=new StringBuilder(320);
    GetWindowText(h,b,b.Capacity);
    return b.ToString();
  }
  static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=9000000};
  static readonly string mode=Environment.GetEnvironmentVariable("ZKALI_WINDOW_MODE");
  static readonly bool previews=mode=="guide"||mode=="dry-run";
  static Choice selected;
  static Form statusBar;
  static Label statusLabel;
  static string ModeName(){
    return mode=="guide"?"操作引导":mode=="dry-run"?"动作预演":mode=="background"?"窗口操作":"原生";
  }
  static void Guide(Node n){
    string label=Short(n.Name);
    if(label.Length==0)label=n.Role;
    statusBar.BeginInvoke((Action)delegate{
      statusLabel.Text="引导  ·  "+label;
      var r=n.Rect;
      if(r.IsEmpty)return;
      var marker=new Form{TopMost=true,FormBorderStyle=FormBorderStyle.None,ShowInTaskbar=false,
        StartPosition=FormStartPosition.Manual,BackColor=Color.FromArgb(16,184,158),
        Bounds=new Rectangle((int)r.Left-3,(int)r.Top-3,(int)r.Width+6,(int)r.Height+6)};
      var outline=new Region(marker.ClientRectangle);
      outline.Exclude(new Rectangle(3,3,(int)r.Width,(int)r.Height));
      marker.Region=outline;
      var hide=new System.Windows.Forms.Timer{Interval=2200};
      hide.Tick+=delegate{hide.Stop();marker.Dispose();hide.Dispose();};
      marker.Show(statusBar);
      statusBar.Activate();
      hide.Start();
    });
  }
  static bool SensitiveAction(Node node,Map args){
    string pattern=@"(?i)删除|移除|付款|支付|购买|转账|提交|发送|发布|清空|授权|确认订单|\b(delete|remove|pay|buy|purchase|send|submit|transfer|publish|erase|checkout)\b";
    if(System.Text.RegularExpressions.Regex.IsMatch(node.Label??"",pattern))return true;
    if(args.ContainsKey("text")&&((string)args["text"]).IndexOfAny(new char[]{'\n','\r'})>=0)return true;
    return false;
  }
  static bool capture,control;
  static volatile bool stopped;
  static readonly Stopwatch clock=Stopwatch.StartNew();
  static readonly List<Node> nodes=new List<Node>();
  static readonly List<object> items=new List<object>();
  static string frame;
  static Bounds bounds;
  static bool sensitive,partial,sent;
  static int visited;
  static Element root;
  static long lastSeen;
  static IntPtr H {get{return selected.Handle;}}
  static string Bundle {get{return "win32."+selected.Name.ToLowerInvariant();}}
  static object App {get{return new {pid=selected.Pid,name=selected.Name,bundle_id=Bundle};}}
  static object Window {get{return new {pid=selected.Pid,window_id=H.ToInt64(),title=Title(H)};}}
  static object Fail(string code,string message,bool fatal=false){
    return new {code=code,message=message,fatal=fatal,sent=sent};
  }
  static bool Live(){
    int pid;
    if(stopped||clock.Elapsed.TotalMinutes>=5||!IsWindowVisible(H)||IsIconic(H)||!IsWindowEnabled(H)||
      GetWindowThreadProcessId(H,out pid)==0||pid!=selected.Pid)return false;
    using(Process p=Process.GetProcessById(pid))return p.StartTime.Ticks==selected.Started;
  }

  static void Pick(){
    using(Form f=new Form()){
      f.Text="ZkaliCode · 窗口授权";
      f.Font=new Font("Microsoft YaHei UI",10);
      f.AutoScaleMode=AutoScaleMode.Dpi;
      f.FormBorderStyle=FormBorderStyle.FixedDialog;
      f.MinimizeBox=f.MaximizeBox=false;
      f.TopMost=true;
      f.StartPosition=FormStartPosition.CenterScreen;
      f.ClientSize=new Size(548,415);
      f.BackColor=Color.White;
      var title=new Label{Text="允许 Agent 在 5 分钟内读取哪个窗口？",Left=22,Top=20,Width=500,Height=34,Font=new Font(f.Font.FontFamily,14,FontStyle.Bold)};
      var hint=new Label{Text="窗口内容会发送给当前模型。请避开密码、支付和敏感信息。允许操作后，Agent 可在该窗口输入或点击，包括提交表单。",Left=24,Top=60,Width=500,Height=52};
      var list=new ListBox{Left=24,Top=116,Width=500,Height=158,IntegralHeight=false,HorizontalScrollbar=true,AccessibleName="窗口列表"};
      int self=Process.GetCurrentProcess().Id;
      EnumWindows(delegate(IntPtr h,IntPtr unused){
        int pid;
        if(!IsWindowVisible(h)||IsIconic(h)||!IsWindowEnabled(h)||GetWindowThreadProcessId(h,out pid)==0||pid==self||Title(h).Trim().Length==0)return true;
        try{
          using(Process p=Process.GetProcessById(pid)){
            list.Items.Add(new Choice{Handle=h,Pid=pid,Name=p.ProcessName,Started=p.StartTime.Ticks});
          }
        }catch(Exception){ /* 进程已退出或不可访问。 */ }
        return true;
      },IntPtr.Zero);
      list.SelectedIndex=-1;
      var write=new CheckBox{Left=24,Top=285,Width=245,Height=32,Text="允许操作选定窗口"};
      var image=new CheckBox{Left=280,Top=285,Width=240,Height=32,Text="允许共享窗口截图"};
      write.Enabled=!previews;
      if(previews){write.Text=ModeName()+" · 不发送输入";hint.Text="只读取你选择的窗口并显示动作建议。内容可能发送给模型，请避开密码和敏感信息。";}
      image.Enabled=Environment.GetEnvironmentVariable("ZKALI_WINDOW_CAPTURE")=="1";
      if(!image.Enabled)image.Text="已在设置中禁止截图";
      var ok=new Button{Left=389,Top=345,Width=135,Height=43,Text="授权所选窗口",Enabled=false,BackColor=Color.FromArgb(30,64,175),ForeColor=Color.White,FlatStyle=FlatStyle.Flat};
      var no=new Button{Left=260,Top=345,Width=115,Height=43,Text="拒绝"};
      list.SelectedIndexChanged+=delegate{ok.Enabled=list.SelectedIndex>=0;};
      f.CancelButton=no;
      f.Controls.AddRange(new Control[]{title,hint,list,write,image,no,ok});
      f.Shown+=delegate{ShowWindow(f.Handle,5);no.Focus();};
      using(var selection=new System.Windows.Forms.Timer{Interval=150}){
        selection.Tick+=delegate{
          if(clock.Elapsed.TotalSeconds>55)Environment.Exit(0);
          ok.Enabled=list.SelectedIndex>=0;
        };
        selection.Start();
        no.Click+=delegate{f.Close();};
        ok.Click+=delegate{
          if(selected!=null||list.SelectedIndex<0)return;
          selected=(Choice)list.Items[list.SelectedIndex];
          capture=image.Enabled&&image.Checked;
          control=write.Enabled&&write.Checked;
          selection.Stop();
          f.CancelButton=null;
          foreach(Control c in f.Controls)c.Visible=false;
          StartControl(f);
        };
        f.FormClosing+=delegate{
          stopped=true;
          if(selected!=null)Environment.Exit(0);
        };
        Application.Run(f);
        if(selected==null){
          Console.ReadLine();
          Reply(Fail("permission_denied","The user declined window access.",true));
          Console.ReadLine();
        }

      }
    }
  }

  static void Reply(object data){
    Console.WriteLine(Convert.ToBase64String(Encoding.UTF8.GetBytes(Json.Serialize(data))));
  }
  public static void Run(){
    SetProcessDPIAware();
    Application.EnableVisualStyles();
    using(var single=new Mutex(false,@"Local\ZkaliCode.WindowControl.v1")){
      bool acquired;
      try{acquired=single.WaitOne(0);}catch(AbandonedMutexException){acquired=true;}
      if(!acquired){Console.ReadLine();Reply(Fail("controller_busy","Another desktop session is active.",true));Console.ReadLine();return;}
      Pick();
    }
  }

  static void StartControl(Form bar){
        bar.Text="ZkaliCode · 窗口控制";
        bar.TopMost=true;
        bar.FormBorderStyle=FormBorderStyle.FixedDialog;
        bar.StartPosition=FormStartPosition.Manual;
        var area=Screen.PrimaryScreen.WorkingArea;
        bar.Location=new Point(area.Right-405,area.Top+18);
        bar.ClientSize=new Size(380,53);
        bar.BackColor=Color.FromArgb(24,34,55);
        bar.Font=new Font("Microsoft YaHei UI",10);
        var badge=new Label{Left=13,Top=15,Width=255,Height=30,ForeColor=Color.White,AutoEllipsis=true,Text=(control?"操作":"只读")+(capture?" + 截图":"")+"  ·  "+selected.Name};
        statusBar=bar;
        statusLabel=badge;
        if(mode!="native")badge.Text=ModeName()+(control?"":" · 只读")+(capture?" + 截图":"")+"  ·  "+selected.Name;
        var stop=new Button{Left=272,Top=8,Width=98,Height=37,Text="停止",ForeColor=Color.White,BackColor=Color.FromArgb(190,44,57),FlatStyle=FlatStyle.Flat};
        stop.Click+=delegate{stopped=true;bar.Close();};
        bar.Controls.AddRange(new Control[]{badge,stop});
        var worker=new Thread(delegate(){
          string line;
          while(!stopped&&(line=Console.ReadLine())!=null){
            sent=false;
            try{
              var args=Json.Deserialize<Map>(Encoding.UTF8.GetString(Convert.FromBase64String(line)));
              Reply(Execute(args));
            }catch(Exception){Reply(Fail("element_unavailable","Window or accessibility provider changed. Observe again.",true));}
          }
          Environment.Exit(0);
        });
        worker.IsBackground=true;
        worker.SetApartmentState(ApartmentState.MTA);
        bar.CancelButton=stop;
        bar.KeyPreview=true;
        bar.KeyDown+=delegate(object sender,KeyEventArgs e){if(e.KeyCode==Keys.Escape)bar.Close();};
        var timer=new System.Windows.Forms.Timer{Interval=500};
        timer.Tick+=delegate{if(clock.Elapsed.TotalMinutes>=5)bar.Close();};
        bar.FormClosed+=delegate{stopped=true;timer.Dispose();};
        timer.Start();
        worker.Start();
  }
  static string Short(string s){return s==null?"":s.Length<=256?s:s.Substring(0,256)+"…";}
  static string Identity(Element el){return String.Join(".",el.GetRuntimeId());}
  static string Role(Element el){return el.Current.ControlType.ProgrammaticName.Replace("ControlType.","");}
  static string Name(Element el){return el.Current.ControlType==ControlType.Edit?"":Short(el.Current.Name);}
  static bool Has(Element el,AutomationProperty property){return true.Equals(el.GetCurrentPropertyValue(property));}
  static void Walk(Element el,int depth,StringBuilder text){
    if(++visited>220||depth>14||clock.ElapsedMilliseconds-lastSeen>4500){partial=true;return;}
    if(el.Current.ProcessId!=selected.Pid){partial=true;return;}
    if(el.Current.IsPassword){sensitive=true;return;}
    if(el.Current.IsOffscreen)return;
    var n=new Node{El=el,Id=Identity(el),Role=Role(el),Name=Name(el),Label=el.Current.Name,Rect=el.Current.BoundingRectangle};
    var a=n.Actions;
    string value="";
    if(el.Current.IsEnabled){
      if(Has(el,Element.IsInvokePatternAvailableProperty))a.Add("invoke");
      if(Has(el,Element.IsTogglePatternAvailableProperty))a.Add("toggle");
      if(Has(el,Element.IsSelectionItemPatternAvailableProperty))a.Add("select");
      if(Has(el,Element.IsExpandCollapsePatternAvailableProperty)){a.Add("expand");a.Add("collapse");}
      if(Has(el,Element.IsScrollPatternAvailableProperty))a.Add("scroll");
      if(Has(el,Element.IsValuePatternAvailableProperty)){
        var v=((ValuePattern)el.GetCurrentPattern(ValuePattern.Pattern)).Current;
        value=Short(v.Value);
        if(!v.IsReadOnly)a.Add("set_value");
      }
      if(el.Current.IsKeyboardFocusable)a.Add("focus");
    }
    int i=nodes.Count;
    nodes.Add(n);
    var rect=n.Rect;
    var box=rect.IsEmpty?null:new int[]{(int)rect.Left-bounds.L,(int)rect.Top-bounds.T,(int)rect.Width,(int)rect.Height};
    items.Add(new {index=i,enabled=el.Current.IsEnabled,role=n.Role,name=n.Name,value=value,actions=a,bounds=box});
    text.Append("[").Append(i).Append("] ").Append(n.Role).Append(" ").Append(Json.Serialize(n.Name));
    if(value.Length!=0)text.Append(" value=").Append(Json.Serialize(value));
    if(a.Count>0)text.Append(" (").Append(String.Join(",",a)).Append(")");
    text.AppendLine();
    var walker=TreeWalker.ControlViewWalker;
    for(var child=walker.GetFirstChild(el);child!=null;child=walker.GetNextSibling(child)){
      Walk(child,depth+1,text);
      if(partial)break;
    }
  }

  static string Screenshot(){
    int w=bounds.R-bounds.L,h=bounds.B-bounds.T;
    if(!capture||partial||sensitive||w<=0||h<=0||(long)w*h>8500000)return null;
    using(var bmp=new Bitmap(w,h,PixelFormat.Format24bppRgb)){
      using(var g=Graphics.FromImage(bmp)){
        IntPtr dc=g.GetHdc();
        try{if(!PrintWindow(H,dc,2))return null;}
        finally{g.ReleaseHdc(dc);}
      }
      using(var stream=new MemoryStream()){
        bmp.Save(stream,ImageFormat.Png);
        if(stream.Length>4000000)return null;
        return Convert.ToBase64String(stream.ToArray());
      }
    }
  }

  static object Observe(Map args){
    nodes.Clear();items.Clear();frame=null;
    sensitive=partial=false;visited=0;
    var text=new StringBuilder(control?"[control enabled]\n":"[read-only]\n");
    lastSeen=clock.ElapsedMilliseconds;
    if(!GetWindowRect(H,out bounds))return Fail("element_unavailable","No window bounds.",true);
    string state=Guid.NewGuid().ToString("N");
    if(!(bool)args["visible"]&&!(bool)args["screenshot"])
      return new {app=App,window=Window,state_id=state,elements=items,text=""};
    Walk(root,0,text);
    string png=null;
    if((bool)args["screenshot"]){
      try{png=Screenshot();}
      catch(ExternalException){ /* 保留 UIA 观察，禁止回退到全屏截图。 */ }
    }
    Bounds after;
    if(!Live()||!GetWindowRect(H,out after)||!after.Equals(bounds)){
      nodes.Clear();
      return Fail("element_unavailable","Window moved during observation.");
    }
    if(png!=null)frame=state;
    if(partial)text.AppendLine("[partial tree]");
    if(sensitive)text.AppendLine("[protected field omitted]");
    return new {app=App,window=Window,state_id=state,elements=items,text=text.ToString(),
      frame=new int[]{bounds.R-bounds.L,bounds.B-bounds.T},partial=partial,snapshot_mode="full",frame_id=frame,png=png,control=control,
      non_actionable_reason=png!=null?null:!capture?"Screenshot sharing off":sensitive?"Protected field":"Capture unavailable or tree incomplete"};
  }

  static bool Matches(Map args,string key,object expected){
    return !args.ContainsKey(key)||String.Equals(args[key].ToString(),expected.ToString(),StringComparison.OrdinalIgnoreCase);
  }
  static Node Find(Map args){
    Bounds now;
    if(clock.ElapsedMilliseconds-lastSeen>90000||!GetWindowRect(H,out now)||!bounds.Equals(now))return null;
    if(args.ContainsKey("index")){
      int i=(int)args["index"];
      return i<nodes.Count?nodes[i]:null;
    }
    if(args.ContainsKey("frame")){
      if(frame==null||frame!=(string)args["frame"])return null;
      var pt=new System.Windows.Point(bounds.L+(int)args["x"],bounds.T+(int)args["y"]);
      if(pt.X>=bounds.R||pt.Y>=bounds.B)return null;
      return nodes.FindLast(n=>n.Rect.Contains(pt));
    }
    return nodes.Find(n=>n.El.Current.HasKeyboardFocus);
  }
  static bool Same(Node n){
    if(n==null||!Live()||n.El.Current.ProcessId!=selected.Pid||n.El.Current.IsPassword||
      n.El.Current.IsOffscreen||!n.El.Current.IsEnabled||Identity(n.El)!=n.Id||
      n.Rect!=n.El.Current.BoundingRectangle||n.El.Current.Name!=n.Label||Role(n.El)!=n.Role)return false;
    var el=n.El;
    for(int depth=0;el!=null&&depth<=16;depth++){
      if(Automation.Compare(root,el))return true;
      el=TreeWalker.ControlViewWalker.GetParent(el);
    }
    return false;
  }
  static object Execute(Map args){
    if(!Live())return Fail("not_authorized","Selected window closed, hidden or unavailable.",true);
    var live=Element.FromHandle(H);
    if(root!=null&&!Automation.Compare(root,live))return Fail("not_authorized","Window replaced.",true);
    root=live;
    if(!Matches(args,"pid",selected.Pid)||!Matches(args,"window_id",H.ToInt64())||
       !Matches(args,"bundle_id",Bundle)||!Matches(args,"name",selected.Name))
       return Fail("not_authorized","Use listApps and bind the selected process by PID.");
    string method=(string)args["method"];
    if(method=="list_apps"||method=="list_windows"||method=="request_access")
      return new {app=App,window=Window,screenshots=capture,control=control};
    if(method=="get_app_state")return Observe(args);
    bool preview=previews||true.Equals(args["preview"]);
    if(!control&&!preview)return Fail("permission_denied","Window is shared read-only.");
    var n=Find(args);
    if(!Same(n))return Fail("element_unavailable","Target changed or stale. Observe again.");
    string action=method;
    if(method=="left_click")action=n.Actions.Find(a=>a=="invoke"||a=="toggle"||a=="select"||a=="focus");
    if(method=="perform_action")action=(string)args["action"];
    if(method=="type"||method=="paste")action="set_value";
    if(action!="point"&&!n.Actions.Contains(action))return Fail("action_unavailable","Control does not support this action.");
    if(mode!="native"&&!preview&&SensitiveAction(n,args))
      return Fail("permission_denied","Sensitive operation. The user must perform it in the selected window.");
    if(preview){
      if(true.Equals(args["guide"]))Guide(n);
      var rect=n.Rect;
      nodes.Clear();frame=null;
      return new {app=App,window=Window,action_sent=false,bounds=rect.IsEmpty?null:new int[]{(int)rect.Left-bounds.L,(int)rect.Top-bounds.T,(int)rect.Width,(int)rect.Height}};
    }
    if(!Live())return Fail("not_authorized","Access ended.",true);
    var e=n.El;
    nodes.Clear();frame=null;
    sent=true;
    switch(action){
      case "set_value":
        var pattern=(ValuePattern)e.GetCurrentPattern(ValuePattern.Pattern);
        string value=(string)args["text"];
        if(method!="set_value"){
          if(!e.Current.HasKeyboardFocus||!String.IsNullOrEmpty(pattern.Current.Value)){
            sent=false;return Fail("action_unavailable","Use setValue for a non-empty editor.");
          }
        }
        pattern.SetValue(value);break;
      case "invoke":((InvokePattern)e.GetCurrentPattern(InvokePattern.Pattern)).Invoke();break;
      case "toggle":((TogglePattern)e.GetCurrentPattern(TogglePattern.Pattern)).Toggle();break;
      case "select":((SelectionItemPattern)e.GetCurrentPattern(SelectionItemPattern.Pattern)).Select();break;
      case "focus":e.SetFocus();break;
      case "expand":((ExpandCollapsePattern)e.GetCurrentPattern(ExpandCollapsePattern.Pattern)).Expand();break;
      case "collapse":((ExpandCollapsePattern)e.GetCurrentPattern(ExpandCollapsePattern.Pattern)).Collapse();break;
      case "scroll":
        string dir=(string)args["dir"];
        bool horizontal=dir=="left"||dir=="right";
        var amount=dir=="left"||dir=="up"?ScrollAmount.LargeDecrement:ScrollAmount.LargeIncrement;
        var scroll=(ScrollPattern)e.GetCurrentPattern(ScrollPattern.Pattern);
        for(int i=0;i<(int)args["pages"];i++){
          if(!Same(n))return Fail("element_unavailable","Scrolling interrupted, verify the result.");
          scroll.Scroll(horizontal?amount:ScrollAmount.NoAmount,horizontal?ScrollAmount.NoAmount:amount);
        }
        break;
      default:sent=false;return Fail("action_unavailable","Unknown action.");
    }
    return new {app=App,window=Window,action_sent=true,dispatch_status="sent",state_sync_status="observe_again"};
  }
}
`;
