"""选配的比赛适配器。接收白名单枚举，永远收不到标题、地点或原始对话。"""
import sys, json, re

def run():
    sys.path.insert(0, sys.argv[1])
    import saig_client
    from saig_usage import metered
    data = json.loads(sys.stdin.buffer.read(256))
    voice = {"crisp":"干练、简洁，先讲重点","soft":"温柔、善解人意","sunny":"活泼、轻快"}[data["voice"]]
    state = {"open":"还在考虑","accepted":"接受后等待","declined":"婉拒后道谢","done":"完成后致谢"}[data["state"]]
    prompt = (f"为校园伙伴写一句日记扉页感想。性格{voice}，氛围为{state}。"
              "只输出一句八到十八个汉字的感想，只谈心情或交流，不得叙述事件、结果、地点、数字、承诺、名字。"
              "干练口吻使用要点、清晰、条理、明确、简洁之一，温柔用谢谢、愿、慢慢、体谅、耐心之一，活泼用呀、啦、咯、嘿、耶之一。")
    result=metered(saig_client.ask)(prompt,order=16,allow_cloud=True,timeout=8)
    text=result.get("text","").strip("“”\" \r\n")
    patterns={"crisp":"要点|清晰|条理|明确|简洁","soft":"谢谢|愿|慢慢|体谅|耐心","sunny":"呀|啦|咯|嘿|耶"}
    if (not re.fullmatch(r"[\u4e00-\u9fff，。！？、]{6,22}",text)
        or re.search("已|送|达|货|付|拒|同意|答应|决定|接单|取|点钟|时间|积分|地址|门|校|楼|到|完|成|约|改|钱|联系|收到|接受|失败|履|元|分|时|[〇零一二三四五六七八九十百千万]",text)
        or not re.search(patterns[data["voice"]],text)):
        return {"ok":False,"code":"CONFLICT"}
    return {"ok":True,"text":text,"model":result.get("model","SAIG")}

if __name__=="__main__":
    try:
        output=run()
    except Exception as err:
        code=getattr(err,"code","UNAVAILABLE")
        output={"ok":False,"code":code if re.fullmatch("[A-Z0-9_]{1,32}",str(code)) else "UNAVAILABLE"}
    print(json.dumps(output,ensure_ascii=True))

